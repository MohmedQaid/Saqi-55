/**
 * SAQI 55 (ساقي 55) — Deterministic Irrigation & Salinity Engine
 * Shared across both the Real-World Farmer Mobile PWA (/app) and the 2D UAE Farm Game (/sim).
 *
 * Scientific References:
 * - Al-Muaini et al. (2019), Agricultural Water Management, 211, 123–131.
 * - Allen et al. (1998), FAO Irrigation and Drainage Paper 56.
 * - ADAFSA (2024), Annual Statistical Report for the Emirate of Abu Dhabi.
 * - EAD (2025) & Abu Dhabi Law No. (5) of 2016 Concerning Groundwater Regulation.
 */

export const MODEL_CONSTANTS = Object.freeze({
  ADULT_CANOPY_AREA_M2: 22.5,
  OFFSHOOT_CANOPY_AREA_M2: 6.0,
  CROP_COEFFICIENT_KC: 0.90,
  DEFAULT_PALMS_PER_ZONE: 100,
  DEFAULT_BUCKET_SECONDS_10L: 40, // 10 L in 40s => 15.0 L/min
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

/**
 * Compute bubbler flow rate in Liters/minute from the 10-Liter bucket stopwatch test.
 * Q_Lpm = (10 / t_seconds) * 60
 */
export function calculateBubblerFlowLpm(bucketSeconds) {
  const numeric = Number(bucketSeconds);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return MODEL_CONSTANTS.DEFAULT_FLOW_LPM;
  }
  const clampedSeconds = Math.min(300, Math.max(4, numeric));
  return Number(((10 / clampedSeconds) * 60).toFixed(2));
}

/**
 * Normalize raw handheld salinity meter reading into ECw (dS/m) and apply sanity clamping (0.5 - 35.0 dS/m).
 * Supported units: 'mS/cm' | 'dS/m' | 'uS/cm' | 'µS/cm' | 'ppm'
 */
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
    // mS/cm or dS/m (1 mS/cm === 1 dS/m)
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

/**
 * Step 1 — Osmotic Uptake Reduction Factor (Ks)
 * Derived from Al-Muaini et al. (2019) empirical saline uptake on UAE date palms.
 * - For ECw <= 4.0: Ks = 1.0
 * - For ECw > 4.0:  Ks = Math.max(0.38, 1.0 - 0.036 * (ECw - 4.0))
 */
export function calculateOsmoticKs(ecwDsm) {
  const ec = Math.max(0, Number(ecwDsm) || 0);
  if (ec <= 4.0) {
    return 1.0;
  }
  return Math.max(0.38, 1.0 - 0.036 * (ec - 4.0));
}

/**
 * Step 3 — Bounded Salt-Flushing Multiplier (M_leach)
 * Prevents classic FAO division-by-zero blowups at high salinity while maintaining desert-sand salt flushing.
 * M_leach = Math.min(1.50, 1.15 + 0.023 * ECw)
 */
export function calculateBoundedLeachingMultiplier(ecwDsm) {
  const ec = Math.max(0, Number(ecwDsm) || 0);
  return Math.min(1.50, 1.15 + 0.023 * ec);
}

/**
 * Core daily SAQI 55 calculation for a single day's ET0 and farm configuration.
 */
export function calculateDailyIrrigation({
  et0MmDay = 6.4,
  ecwDsm = 15.0,
  palmStage = 'adult', // 'adult' | 'offshoot'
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

  // Step 1: Osmotic reduction factor
  const ks = calculateOsmoticKs(safeEcw);

  // Step 2: Tree Adjusted Daily Water Uptake (1 mm over 1 m² = 1 Liter)
  const etcAdjLiters = safeEt0 * kc * canopyAreaM2 * ks;

  // Step 3: Bounded Salt-Flushing Multiplier
  const mLeach = calculateBoundedLeachingMultiplier(safeEcw);
  const targetLitersPerPalm = Math.round(etcAdjLiters * mLeach);
  const rinseBufferLiters = Math.max(0, targetLitersPerPalm - Math.round(etcAdjLiters));

  // Step 4: Valve runtime & safety modes
  const valveMinutes = Math.max(1, Math.round(targetLitersPerPalm / safeFlowLpm));

  const ecLimit = isOffshoot
    ? MODEL_CONSTANTS.OFFSHOOT_SALINITY_LIMIT_DSM
    : MODEL_CONSTANTS.ADULT_SALINITY_LIMIT_DSM;

  const exceedsSalinityLimit = safeEcw > ecLimit;
  const atOrAboveSalinityLimit = safeEcw >= ecLimit;

  let sweetWaterMixRatio = 0;
  let safetyMode = 'normal'; // 'normal' | 'caution_limit' | 'mixing_active' | 'safe_survival'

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
    // At 15.0 dS/m (adult) or 5.0 dS/m (offshoot) without sweet water: alert owner cleanly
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

/**
 * Run a full 365-day simulation across daily weather series comparing:
 * - Level 1 (Traditional Fixed 275 L/palm/day habit)
 * - Level 2 (SAQI 55 Dynamic ET0 + Salinity-Bounded Watering)
 */
export function simulate365Days({
  dailyWeather = [],
  ecwDsm = 15.0,
  palmStage = 'adult',
  flowLpm = MODEL_CONSTANTS.DEFAULT_FLOW_LPM,
  palmsPerZone = MODEL_CONSTANTS.DEFAULT_PALMS_PER_ZONE,
  hasSweetWater = false
} = {}) {
  const quotaM3 =
    (MODEL_CONSTANTS.LAW_NO_5_QUOTA_M3_PER_100_PALMS * palmsPerZone) / 100;
  const saltGramsPerLiter = MODEL_CONSTANTS.SALT_GRAMS_PER_LITER_PER_DSM * ecwDsm;
  const traditionalValveMinutes = Math.round(
    MODEL_CONSTANTS.TRADITIONAL_FIXED_LITERS_PER_DAY / flowLpm
  );

  let cumTradLiters = 0;
  let cumSaqiLiters = 0;
  let cumTradSaltKg = 0;
  let cumSaqiSaltKg = 0;

  let tradQuotaBreachDay = null;
  let saqiQuotaBreachDay = null;

  // Root-zone soil salinity & surface crust state tracking (dS/m equivalent)
  let tradSoilEce = 9.5;
  let saqiSoilEce = 9.5;
  let tradSurfaceCrust = 0.05; // 0..1 visual crust severity
  let saqiSurfaceCrust = 0.04;

  const days = dailyWeather.map((entry, idx) => {
    const dayNumber = idx + 1;
    const et0 = Number(entry.et0) || 6.4;
    const tempMax = Number(entry.tempMax) || 34.0;

    const saqi = calculateDailyIrrigation({
      et0MmDay: et0,
      ecwDsm,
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

    // Soil & surface basin salt balance dynamics:
    // Traditional 275 L/day over-irrigates beyond uptake+drainage capacity of basin rings,
    // causing evaporative surface salt crusting and rising saline waterlogged stress.
    const excessUnabsorbedLiters = Math.max(0, tradPalmLiters - saqi.targetLitersPerPalm);
    tradSoilEce = Math.min(26.5, tradSoilEce + (excessUnabsorbedLiters / 275) * 0.042);
    tradSurfaceCrust = Math.min(0.95, tradSurfaceCrust + (excessUnabsorbedLiters / 275) * 0.0038);

    // SAQI 55 applies exact bounded leaching buffer (M_leach ~ 1.495 at 15 dS/m),
    // keeping root-zone ECe stabilized around sandy-soil equilibrium (~11.8 dS/m) without crusting.
    const targetEquilibriumEce = 8.2 + ecwDsm * 0.24;
    saqiSoilEce += (targetEquilibriumEce - saqiSoilEce) * 0.04;
    saqiSurfaceCrust = Math.min(0.14, 0.04 + (dayNumber / 365) * 0.06);

    return {
      day: dayNumber,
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

  return {
    palmsPerZone,
    ecwDsm,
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
