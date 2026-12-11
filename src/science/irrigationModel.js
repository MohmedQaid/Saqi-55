/**
 * Shared irrigation and salinity engine used by /app and /sim.
 * Equations adapted from Al-Muaini et al. (2019) and FAO-56 (Allen et al., 1998).
 */

export const MODEL_CONSTANTS = Object.freeze({
  ADULT_CANOPY_AREA_M2: 22.5,
  OFFSHOOT_CANOPY_AREA_M2: 6.0,
  CROP_COEFFICIENT_KC: 0.90,
  DEFAULT_PALMS_PER_ZONE: 100,
  DEFAULT_BUCKET_SECONDS_10L: 40,
  DEFAULT_FLOW_LPM: 15.0,
  DEFAULT_EC_SWEET_DSM: 0.5,
  MIN_VALID_ECW_DSM: 0.5,
  MAX_VALID_ECW_DSM: 35.0,
  ADULT_SALINITY_LIMIT_DSM: 15.0,
  OFFSHOOT_SALINITY_LIMIT_DSM: 5.0,
  TRADITIONAL_FIXED_LITERS_PER_DAY: 275,
  LAW_NO_5_QUOTA_M3_PER_100_PALMS: 6000,
  SALT_GRAMS_PER_LITER_PER_DSM: 0.64,
  AL_DHAFRA_COORDS: Object.freeze({
    latitude: 23.65,
    longitude: 53.70,
    name: 'Al Dhafra Oasis, Abu Dhabi'
  }),
  AL_DHAFRA_REGIONAL_STATS: Object.freeze({
    farmsCount: 8980,
    palmsCount: 2350000,
    abuDhabiSharePercent: 35,
    salineGroundwaterPercent: 97,
    overExtractionMultiplier: 20
  })
});

export function calculateBubblerFlowLpm(bucketSeconds) {
  const numeric = Number(bucketSeconds);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return MODEL_CONSTANTS.DEFAULT_FLOW_LPM;
  }
  const clampedSeconds = Math.min(300, Math.max(4, numeric));
  return Number(((10 / clampedSeconds) * 60).toFixed(2));
}

export function normalizeSalinityReading(rawValue, unit = 'mS/cm') {
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    return {
      raw: rawValue,
      unit,
      unclampedDsm: MODEL_CONSTANTS.MIN_VALID_ECW_DSM,
      ecwDsm: MODEL_CONSTANTS.MIN_VALID_ECW_DSM,
      wasClamped: true,
      autoUnitHint: null
    };
  }

  let converted = num;
  let autoUnitHint = null;
  const normalizedUnit = String(unit).trim();

  if (normalizedUnit === 'uS/cm' || normalizedUnit === 'µS/cm') {
    converted = num / 1000;
  } else if (normalizedUnit === 'ppm') {
    converted = num / 640;
  } else {
    // 1 mS/cm === 1 dS/m
    converted = num;
    if (num >= 250 && num < 4500) {
      autoUnitHint = 'ppm';
    } else if (num >= 4500) {
      autoUnitHint = 'uS/cm';
    }
  }

  const wasClamped =
    converted < MODEL_CONSTANTS.MIN_VALID_ECW_DSM ||
    converted > MODEL_CONSTANTS.MAX_VALID_ECW_DSM;

  const ecwDsm = Number(
    Math.min(
      MODEL_CONSTANTS.MAX_VALID_ECW_DSM,
      Math.max(MODEL_CONSTANTS.MIN_VALID_ECW_DSM, converted)
    ).toFixed(2)
  );

  return {
    raw: num,
    unit: normalizedUnit,
    unclampedDsm: Number(converted.toFixed(3)),
    ecwDsm,
    wasClamped,
    autoUnitHint
  };
}

// Osmotic uptake reduction Ks (Al-Muaini et al., 2019)
export function calculateOsmoticKs(ecwDsm) {
  const ec = Math.max(0, Number(ecwDsm) || 0);
  if (ec <= 4.0) {
    return 1.0;
  }
  return Math.max(0.38, 1.0 - 0.036 * (ec - 4.0));
}

// Bounded sandy-soil salt-flushing multiplier (avoids FAO hyper-saline division by zero)
export function calculateBoundedLeachingMultiplier(ecwDsm) {
  const ec = Math.max(0, Number(ecwDsm) || 0);
  return Math.min(1.50, 1.15 + 0.023 * ec);
}

export function calculateDailyIrrigation({
  et0MmDay = 6.4,
  ecwDsm = 15.0,
  palmStage = 'adult',
  flowLpm = MODEL_CONSTANTS.DEFAULT_FLOW_LPM,
  palmsPerZone = MODEL_CONSTANTS.DEFAULT_PALMS_PER_ZONE,
  hasSweetWater = false,
  ecSweetDsm = MODEL_CONSTANTS.DEFAULT_EC_SWEET_DSM
} = {}) {
  const safeEt0 = Math.max(0.5, Number(et0MmDay) || 6.4);
  const { ecwDsm: safeEcw } = normalizeSalinityReading(ecwDsm, 'dS/m');
  const isOffshoot = palmStage === 'offshoot';
  const canopyAreaM2 = isOffshoot
    ? MODEL_CONSTANTS.OFFSHOOT_CANOPY_AREA_M2
    : MODEL_CONSTANTS.ADULT_CANOPY_AREA_M2;
  const kc = MODEL_CONSTANTS.CROP_COEFFICIENT_KC;
  const safeFlowLpm = Math.max(1, Number(flowLpm) || MODEL_CONSTANTS.DEFAULT_FLOW_LPM);
  const safePalms = Math.max(1, Math.round(Number(palmsPerZone) || MODEL_CONSTANTS.DEFAULT_PALMS_PER_ZONE));

  const ks = calculateOsmoticKs(safeEcw);
  const etcAdjLiters = safeEt0 * kc * canopyAreaM2 * ks;
  const mLeach = calculateBoundedLeachingMultiplier(safeEcw);
  const targetLitersPerPalm = Math.round(etcAdjLiters * mLeach);
  const rinseBufferLiters = Math.max(0, targetLitersPerPalm - Math.round(etcAdjLiters));
  const valveMinutes = Math.max(1, Math.round(targetLitersPerPalm / safeFlowLpm));

  const ecLimit = isOffshoot
    ? MODEL_CONSTANTS.OFFSHOOT_SALINITY_LIMIT_DSM
    : MODEL_CONSTANTS.ADULT_SALINITY_LIMIT_DSM;

  const exceedsSalinityLimit = safeEcw > ecLimit;
  const atOrAboveSalinityLimit = safeEcw >= ecLimit;

  let sweetWaterMixRatio = 0;
  let safetyMode = 'normal';

  if (exceedsSalinityLimit) {
    if (hasSweetWater && safeEcw > ecSweetDsm) {
      sweetWaterMixRatio = Math.min(
        0.95,
        Math.max(0, (safeEcw - ecLimit) / (safeEcw - ecSweetDsm))
      );
      safetyMode = 'mixing_active';
    } else {
      safetyMode = 'safe_survival';
    }
  } else if (atOrAboveSalinityLimit && !hasSweetWater) {
    safetyMode = 'safe_survival';
  }

  const zoneTotalLiters = targetLitersPerPalm * safePalms;
  const zoneTotalM3 = zoneTotalLiters / 1000;
  const traditionalZoneLiters = MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY * safePalms;
  const dailySaltGramsPerPalm = targetLitersPerPalm * MODEL_CONSTANTS.SALT_GRAMS_PER_LITER_PER_DSM * safeEcw;

  return {
    et0MmDay: Number(safeEt0.toFixed(2)),
    ecwDsm: safeEcw,
    palmStage: isOffshoot ? 'offshoot' : 'adult',
    canopyAreaM2,
    kc,
    ks: Number(ks.toFixed(3)),
    etcAdjLiters: Number(etcAdjLiters.toFixed(1)),
    mLeach: Number(mLeach.toFixed(3)),
    rinseBufferLiters,
    targetLitersPerPalm,
    valveMinutes,
    flowLpm: safeFlowLpm,
    palmsPerZone: safePalms,
    zoneTotalLiters,
    zoneTotalM3: Number(zoneTotalM3.toFixed(3)),
    traditionalLitersPerPalm: MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY,
    traditionalZoneLiters,
    litersSavedTodayPerPalm: MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY - targetLitersPerPalm,
    percentSavedToday: Number(
      (((MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY - targetLitersPerPalm) /
        MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY) *
        100).toFixed(1)
    ),
    dailySaltKgZone: Number(((dailySaltGramsPerPalm * safePalms) / 1000).toFixed(2)),
    ecLimit,
    exceedsSalinityLimit,
    hasSweetWater: Boolean(hasSweetWater),
    sweetWaterMixRatio: Number(sweetWaterMixRatio.toFixed(3)),
    sweetWaterMixPercent: Math.round(sweetWaterMixRatio * 100),
    wellWaterMixPercent: 100 - Math.round(sweetWaterMixRatio * 100),
    safetyMode
  };
}

// Weekly Al Dhafra well salinity profile (52 weekly EC-pen checks across winter recharge & summer drawdown)
export function getWeeklyWellSalinityDsm(dayNumber = 1, baseEcwDsm = 15.0) {
  const weekIndex = Math.min(51, Math.max(0, Math.floor((Math.max(1, dayNumber) - 1) / 7)));
  const seasonal = -1.2 * Math.cos(((weekIndex - 3) / 52) * 2 * Math.PI);
  const aquiferWave = 0.22 * Math.sin(weekIndex * 0.75 + 0.4);
  const raw = baseEcwDsm + seasonal + aquiferWave;
  return Number(
    Math.min(
      MODEL_CONSTANTS.MAX_VALID_ECW_DSM,
      Math.max(MODEL_CONSTANTS.MIN_VALID_ECW_DSM, raw)
    ).toFixed(1)
  );
}

export function simulate365Days({
  dailyWeather = [],
  ecwDsm = 15.0,
  seasonalSalinity = true,
  palmStage = 'adult',
  flowLpm = MODEL_CONSTANTS.DEFAULT_FLOW_LPM,
  palmsPerZone = MODEL_CONSTANTS.DEFAULT_PALMS_PER_ZONE,
  hasSweetWater = false
} = {}) {
  const quotaM3 =
    (MODEL_CONSTANTS.LAW_NO_5_QUOTA_M3_PER_100_PALMS * palmsPerZone) / 100;
  const traditionalValveMinutes = Math.round(
    MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY / flowLpm
  );

  let cumTradLiters = 0;
  let cumSaqiLiters = 0;
  let cumTradSaltKg = 0;
  let cumSaqiSaltKg = 0;
  let sumEcw = 0;
  let minEcw = Infinity;
  let maxEcw = -Infinity;

  let tradQuotaBreachDay = null;
  let saqiQuotaBreachDay = null;

  let tradSoilEce = 9.5;
  let saqiSoilEce = 9.5;
  let tradSurfaceCrust = 0.05;
  let saqiSurfaceCrust = 0.04;

  const days = dailyWeather.map((entry, idx) => {
    const dayNumber = idx + 1;
    const weekNumber = Math.min(52, Math.floor(idx / 7) + 1);
    const isWeeklyCheckDay = idx % 7 === 0;
    const dayEcw = seasonalSalinity
      ? getWeeklyWellSalinityDsm(dayNumber, ecwDsm)
      : ecwDsm;

    sumEcw += dayEcw;
    if (dayEcw < minEcw) minEcw = dayEcw;
    if (dayEcw > maxEcw) maxEcw = dayEcw;

    const saltGramsPerLiter = MODEL_CONSTANTS.SALT_GRAMS_PER_LITER_PER_DSM * dayEcw;
    const et0 = Number(entry.et0) || 6.4;
    const tempMax = Number(entry.tempMax) || 34.0;

    const saqi = calculateDailyIrrigation({
      et0MmDay: et0,
      ecwDsm: dayEcw,
      palmStage,
      flowLpm,
      palmsPerZone,
      hasSweetWater
    });

    const tradPalmLiters = MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY;
    const tradZoneLiters = tradPalmLiters * palmsPerZone;
    const saqiZoneLiters = saqi.zoneTotalLiters;

    cumTradLiters += tradZoneLiters;
    cumSaqiLiters += saqiZoneLiters;

    const tradDaySaltKg = (tradZoneLiters * saltGramsPerLiter) / 1000;
    const saqiDaySaltKg = (saqiZoneLiters * saltGramsPerLiter) / 1000;

    cumTradSaltKg += tradDaySaltKg;
    cumSaqiSaltKg += saqiDaySaltKg;

    const cumTradM3 = cumTradLiters / 1000;
    const cumSaqiM3 = cumSaqiLiters / 1000;

    if (tradQuotaBreachDay === null && cumTradM3 > quotaM3) {
      tradQuotaBreachDay = dayNumber;
    }
    if (saqiQuotaBreachDay === null && cumSaqiM3 > quotaM3) {
      saqiQuotaBreachDay = dayNumber;
    }

    const excessUnabsorbedLiters = Math.max(0, tradPalmLiters - saqi.targetLitersPerPalm);
    tradSoilEce = Math.min(26.5, tradSoilEce + (excessUnabsorbedLiters / 275) * 0.042);
    tradSurfaceCrust = Math.min(0.95, tradSurfaceCrust + (excessUnabsorbedLiters / 275) * 0.0038);

    const targetEquilibriumEce = 8.2 + dayEcw * 0.24;
    saqiSoilEce += (targetEquilibriumEce - saqiSoilEce) * 0.04;
    saqiSurfaceCrust = Math.min(0.14, 0.04 + (dayNumber / 365) * 0.06);

    return {
      day: dayNumber,
      week: weekNumber,
      isWeeklyCheckDay,
      ecwDsm: dayEcw,
      date: entry.date || `2025-D${dayNumber}`,
      monthIndex: entry.monthIndex ?? Math.min(11, Math.floor((dayNumber - 1) / 30.42)),
      et0,
      tempMax,
      tradPalmLiters,
      saqiPalmLiters: saqi.targetLitersPerPalm,
      etcAdjLiters: saqi.etcAdjLiters,
      rinseBufferLiters: saqi.rinseBufferLiters,
      tradValveMinutes: traditionalValveMinutes,
      saqiValveMinutes: saqi.valveMinutes,
      cumTradM3: Number(cumTradM3.toFixed(1)),
      cumSaqiM3: Number(cumSaqiM3.toFixed(1)),
      cumTradSaltTons: Number((cumTradSaltKg / 1000).toFixed(2)),
      cumSaqiSaltTons: Number((cumSaqiSaltKg / 1000).toFixed(2)),
      tradSoilEce: Number(tradSoilEce.toFixed(1)),
      saqiSoilEce: Number(saqiSoilEce.toFixed(1)),
      tradSurfaceCrust: Number(tradSurfaceCrust.toFixed(3)),
      saqiSurfaceCrust: Number(saqiSurfaceCrust.toFixed(3))
    };
  });

  const totalTradM3 = Number((cumTradLiters / 1000).toFixed(1));
  const totalSaqiM3 = Number((cumSaqiLiters / 1000).toFixed(1));
  const savedM3 = Number((totalTradM3 - totalSaqiM3).toFixed(1));
  const savedLiters = Math.round(cumTradLiters - cumSaqiLiters);
  const percentSaved =
    cumTradLiters > 0
      ? Number((((cumTradLiters - cumSaqiLiters) / cumTradLiters) * 100).toFixed(1))
      : 0;

  const totalTradSaltTons = Number((cumTradSaltKg / 1000).toFixed(1));
  const totalSaqiSaltTons = Number((cumSaqiSaltKg / 1000).toFixed(1));
  const saltAvoidedTons = Number((totalTradSaltTons - totalSaqiSaltTons).toFixed(1));

  const meanSaqiLitersPerPalm =
    days.length > 0
      ? Math.round(cumSaqiLiters / (days.length * palmsPerZone))
      : 137;

  const meanEt0 =
    days.length > 0
      ? Number(
          (days.reduce((acc, d) => acc + d.et0, 0) / days.length).toFixed(2)
        )
      : 7.48;

  const meanEcwDsm =
    days.length > 0 ? Number((sumEcw / days.length).toFixed(1)) : ecwDsm;

  return {
    palmsPerZone,
    ecwDsm: meanEcwDsm,
    minEcwDsm: Number.isFinite(minEcw) ? minEcw : ecwDsm,
    maxEcwDsm: Number.isFinite(maxEcw) ? maxEcw : ecwDsm,
    weeklySaltChecksCount: 52,
    flowLpm,
    quotaM3,
    meanEt0,
    meanSaqiLitersPerPalm,
    traditionalLitersPerPalm: MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY,
    totalTradM3,
    totalSaqiM3,
    savedM3,
    savedLiters,
    percentSaved,
    totalTradSaltTons,
    totalSaqiSaltTons,
    saltAvoidedTons,
    tradQuotaBreachDay,
    saqiQuotaBreachDay,
    tradQuotaCompliant: tradQuotaBreachDay === null,
    saqiQuotaCompliant: saqiQuotaBreachDay === null,
    finalTradSoilEce: days.length ? days[days.length - 1].tradSoilEce : 24.0,
    finalSaqiSoilEce: days.length ? days[days.length - 1].saqiSoilEce : 11.8,
    days
  };
}
