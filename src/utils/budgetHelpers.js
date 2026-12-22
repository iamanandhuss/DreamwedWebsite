/**
 * Shared financial calculation, crew-event normalization, and text export helpers
 * for Dreamwed Office (Budget Tracker & Package Planner).
 */

export const STUDIO_RATES_VERSION = 2;

export const DEFAULT_STUDIO_RATES = {
  ratesVersion: STUDIO_RATES_VERSION,
  photoCharge: 12000,
  videoCharge: 12000,
  stdPhotoCharge: 6000,
  stdVideoCharge: 6000,
  stdPerPhotoCharge: 100,
  albumCoverCharge: 2000,
  albumLeafCharge: 75,
  albumDesigningCharge: 300,
  videoEditingCharge: 4000,
  pendriveCharge: 1000,
  frame12x18Charge: 290,
  reelCharge: 500
};

/**
 * Ensures studio settings carry the latest default rates version (v2).
 * Migrates legacy unversioned defaults (8000 editing / 500 pendrive) once cleanly.
 */
export function normalizeStudioSettings(raw) {
  if (!raw || typeof raw !== "object" || raw.ratesVersion !== STUDIO_RATES_VERSION) {
    return { ...DEFAULT_STUDIO_RATES };
  }
  return { ...DEFAULT_STUDIO_RATES, ...raw };
}

/**
 * Common studio event presets for dropdown selection in the wizard/editor.
 */
export const COMMON_EVENT_TYPES = [
  "Wedding",
  "Reception",
  "Haldi",
  "Engagement",
  "Save the Date",
  "Mehendi",
  "Sangeet"
];

/**
 * Returns quick-pick rate options for Photographer/Videographer rows
 * ONLY for Reception or Wedding events so other events (e.g. Haldi) stay clean.
 */
export function getCrewRatePresets(eventName = "") {
  const lower = String(eventName || "").toLowerCase();
  if (lower.includes("reception")) {
    return [
      { label: "Option 1", value: 5000 },
      { label: "Option 2", value: 8000 },
      { label: "Option 3", value: 1000 }
    ];
  }
  if (lower.includes("wedding") && !lower.includes("pre-wedding") && !lower.includes("prewedding")) {
    return [
      { label: "Option 1", value: 12000 },
      { label: "Option 2", value: 10000 }
    ];
  }
  return [];
}

export function getDefaultCrewRate(eventName = "", role = "photo", settings = DEFAULT_STUDIO_RATES) {
  const lower = String(eventName || "").toLowerCase();
  if (lower.includes("reception")) return 5000;
  if (lower.includes("wedding") && !lower.includes("pre-wedding") && !lower.includes("prewedding")) {
    return 12000;
  }
  return role === "video"
    ? Number(settings?.videoCharge ?? DEFAULT_STUDIO_RATES.videoCharge)
    : Number(settings?.photoCharge ?? DEFAULT_STUDIO_RATES.photoCharge);
}

export function generateId() {
  return "_" + Math.random().toString(36).substring(2, 11);
}

export function formatINR(amount) {
  const num = Number(amount || 0);
  if (isNaN(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(num);
}

export function formatEventDate(dateVal) {
  if (!dateVal) return "";
  const parts = String(dateVal).split("-");
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const dateObj = new Date(year, month, day);
    if (!isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    }
  }
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

export function calculateBudgetFinancials(b) {
  if (!b) {
    return {
      packagePrice: 0,
      logisticsExpense: 0,
      crewExpense: 0,
      stdExpense: 0,
      albumExpense: 0,
      framesExpense: 0,
      mediaExpense: 0,
      customExpense: 0,
      totalExpense: 0,
      netProfit: 0,
      marginPercent: 0,
      myPersonalFees: 0,
      myTotalEarnings: 0
    };
  }

  const travelCharge = Number(b.travelCharge) || 0;
  const stayExpense = Number(b.stayExpense) || 0;
  const foodExpense = Number(b.foodExpense) || 0;
  const droneCharge = Number(b.droneCharge) || 0;
  const videoEditingCharge = Number(b.videoEditingCharge) || 0;
  const pendriveCharge = Number(b.pendriveCharge) || 0;

  const logisticsExpense =
    (b.travelPaidByCustomer ? 0 : travelCharge) + stayExpense + foodExpense;
  const crewPhotoExpense = (b.photographers || []).reduce(
    (sum, p) => sum + (Number(p.charge) || 0),
    0
  );
  const crewVideoExpense = (b.videographers || []).reduce(
    (sum, v) => sum + (Number(v.charge) || 0),
    0
  );
  const crewExpense = crewPhotoExpense + crewVideoExpense + droneCharge;

  const stdPhotoCharge = Number(b.stdPhotoCharge) || 0;
  const stdVideoCharge = Number(b.stdVideoCharge) || 0;
  const stdPerPhotoCharge = Number(b.stdPerPhotoCharge) || 0;
  const stdPhotoQty = Number(b.stdPhotoQty) || 0;
  const stdEditingCharge = Number(b.stdEditingCharge) || 0;
  const stdExpense =
    stdPhotoCharge +
    stdVideoCharge +
    stdPhotoQty * stdPerPhotoCharge +
    stdEditingCharge;

  const albumQty = Number(b.albumQty) || 0;
  const albumCoverCharge = Number(b.albumCoverCharge) || 0;
  const albumLeafs = Number(b.albumLeafs) || 0;
  const albumLeafCharge = Number(b.albumLeafCharge) || 0;
  const albumDesigningCharge = Number(b.albumDesigningCharge) || 0;

  const albumPrintingExpense =
    albumQty * (albumCoverCharge + albumLeafs * albumLeafCharge);
  const albumDesigningExpense = albumQty * albumLeafs * albumDesigningCharge;
  const albumExpense = albumPrintingExpense + albumDesigningExpense;

  const framesExpense = (b.frames || []).reduce(
    (sum, f) => sum + (Number(f.qty) || 0) * (Number(f.charge) || 0),
    0
  );
  const mediaExpense = videoEditingCharge + pendriveCharge;
  const customExpense = (b.customExpenses || []).reduce(
    (sum, c) => sum + (Number(c.charge) || 0),
    0
  );

  const totalExpense =
    logisticsExpense +
    crewExpense +
    stdExpense +
    albumExpense +
    framesExpense +
    mediaExpense +
    customExpense;

  let packagePrice = Number(b.packagePrice) || 0;
  let netProfit = 0;

  if (b.budgetMode === "inverse") {
    netProfit = Number(b.targetProfit) || 0;
    packagePrice = netProfit + totalExpense;
  } else {
    netProfit = packagePrice - totalExpense;
  }

  let marginPercent = 0;
  if (packagePrice > 0) {
    if (netProfit >= 0) {
      marginPercent = Math.round((netProfit / packagePrice) * 100);
    } else {
      marginPercent =
        totalExpense > 0
          ? -Math.min(100, Math.round((Math.abs(netProfit) / totalExpense) * 100))
          : -100;
    }
  } else if (totalExpense > 0) {
    marginPercent = -100;
  }

  const myPhotoFees = (b.photographers || []).reduce(
    (sum, p) => sum + (p.isMe ? Number(p.charge) || 0 : 0),
    0
  );
  const myVideoFees = (b.videographers || []).reduce(
    (sum, v) => sum + (v.isMe ? Number(v.charge) || 0 : 0),
    0
  );
  const myStdPhotoFees = b.stdPhotoIsMe ? stdPhotoCharge : 0;
  const myStdVideoFees = b.stdVideoIsMe ? stdVideoCharge : 0;
  const myPersonalFees =
    myPhotoFees + myVideoFees + myStdPhotoFees + myStdVideoFees;
  const myTotalEarnings = netProfit + myPersonalFees;

  return {
    packagePrice,
    logisticsExpense,
    crewExpense,
    stdExpense,
    albumExpense,
    framesExpense,
    mediaExpense,
    customExpense,
    totalExpense,
    netProfit,
    marginPercent,
    myPersonalFees,
    myTotalEarnings
  };
}

/**
 * Ensures every photographer and videographer has a valid eventId pointing
 * into event.eventsList when eventsList is non-empty.
 */
export function ensureCrewHaveEventIds(event) {
  if (!event) return event;
  const events = event.eventsList || [];
  if (events.length === 0) return event;

  const stopWords = new Set(["the", "and", "for", "with", "only", "photo", "video", "coverage", "ceremony", "shoot", "session"]);
  const validIds = new Set(events.map((e) => e.id));
  const mapNameToEventId = (name = "") => {
    const lowerName = name.toLowerCase();
    for (const ev of events) {
      if (ev.name && lowerName.includes(ev.name.toLowerCase())) {
        return ev.id;
      }
    }
    for (const ev of events) {
      const tokens = (ev.name || "")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !stopWords.has(t));
      if (tokens.some((tok) => lowerName.includes(tok))) {
        return ev.id;
      }
    }
    return events[0].id;
  };

  return {
    ...event,
    photographers: (event.photographers || []).map((p) => ({
      ...p,
      eventId: p.eventId && validIds.has(p.eventId) ? p.eventId : mapNameToEventId(p.name)
    })),
    videographers: (event.videographers || []).map((v) => ({
      ...v,
      eventId: v.eventId && validIds.has(v.eventId) ? v.eventId : mapNameToEventId(v.name)
    }))
  };
}

/**
 * Two-way merge of local and cloud budgets by id and updatedAt/createdAt timestamp,
 * skipping any explicitly deleted IDs.
 */
export function mergeOfficeBudgets(localList = [], remoteList = [], deletedIds = []) {
  const deletedSet = new Set(deletedIds || []);
  const byId = new Map();

  const getStamp = (item) => {
    const ts = Date.parse(item?.updatedAt || item?.createdAt || 0);
    return Number.isNaN(ts) ? 0 : ts;
  };

  const consider = (item) => {
    if (!item || !item.id || deletedSet.has(item.id)) return;
    const prev = byId.get(item.id);
    if (!prev || getStamp(item) >= getStamp(prev)) {
      byId.set(item.id, item);
    }
  };

  (Array.isArray(remoteList) ? remoteList : []).forEach(consider);
  (Array.isArray(localList) ? localList : []).forEach(consider);

  return Array.from(byId.values()).sort((a, b) => getStamp(b) - getStamp(a));
}

export function formatBudgetSummaryText(b, fin) {
  const stats = fin || calculateBudgetFinancials(b);
  let text = `WEDDING BUDGET SUMMARY - ${(b.clientName || "Wedding Client").toUpperCase()}\n`;
  text += `Location: ${b.location || "N/A"} | Date: ${formatEventDate(b.date) || "TBD"}\n`;
  text += `===================================\n`;
  text += `Package Revenue: ${formatINR(stats.packagePrice)}\n`;
  text += `Total Expenses: ${formatINR(stats.totalExpense)}\n`;
  text += `Net Profit: ${formatINR(stats.netProfit)} (${stats.marginPercent}%)\n`;
  if (stats.myPersonalFees > 0) {
    text += `My Crew Fees (I did it): +${formatINR(stats.myPersonalFees)}\n`;
  }
  text += `Total Personal Earnings: ${formatINR(stats.myTotalEarnings)}\n\n`;
  text += `EXPENSE BREAKDOWN:\n`;
  text += `- Travel & Logistics Cost: ${formatINR(stats.logisticsExpense)}\n`;
  if (Number(b.travelCharge) > 0) {
    text += `  * Fuel/Fare: ${formatINR(b.travelCharge)}${b.travelPaidByCustomer ? " (Paid by Customer)" : ""}\n`;
  }
  if (Number(b.stayExpense) > 0) text += `  * Accommodation: ${formatINR(b.stayExpense)}\n`;
  if (Number(b.foodExpense) > 0) text += `  * Food/Meals: ${formatINR(b.foodExpense)}\n`;

  text += `- Crew Cost (Photo & Video): ${formatINR(stats.crewExpense)}\n`;
  (b.photographers || []).forEach((p, idx) => {
    text += `  * Photographer #${idx + 1} (${p.name || "Staff"}): ${formatINR(p.charge)}\n`;
  });
  (b.videographers || []).forEach((v, idx) => {
    text += `  * Videographer #${idx + 1} (${v.name || "Staff"}): ${formatINR(v.charge)}\n`;
  });
  if (Number(b.droneCharge) > 0) {
    text += `  * Drone Operator: ${formatINR(b.droneCharge)}\n`;
  }

  if (stats.stdExpense > 0) {
    text += `- Save the Date Cost: ${formatINR(stats.stdExpense)}\n`;
    if (Number(b.stdPhotoCharge) > 0) text += `  * Photographer: ${formatINR(b.stdPhotoCharge)}\n`;
    if (Number(b.stdVideoCharge) > 0) text += `  * Videographer: ${formatINR(b.stdVideoCharge)}\n`;
    if (Number(b.stdPhotoQty) > 0) {
      text += `  * Photo Prints: ${b.stdPhotoQty} @ ${formatINR(b.stdPerPhotoCharge)} each\n`;
    }
    if (Number(b.stdEditingCharge) > 0) text += `  * Video Editing: ${formatINR(b.stdEditingCharge)}\n`;
  }

  text += `- Albums Cost: ${formatINR(stats.albumExpense)}\n`;
  text += `  * ${b.albumQty || 0} Album(s) with ${b.albumLeafs || 0} leafs each\n`;
  text += `  * Designing: ${b.albumQty || 0} x ${b.albumLeafs || 0} leafs @ ${formatINR(b.albumDesigningCharge)}/leaf\n`;

  text += `- Photo Frames Cost: ${formatINR(stats.framesExpense)}\n`;
  (b.frames || []).forEach((f) => {
    text += `  * Frame [${f.size}]: Qty ${f.qty} @ ${formatINR(f.charge)} each\n`;
  });

  text += `- Media & Deliverables Cost: ${formatINR(stats.mediaExpense)}\n`;
  text += `  * Editing: ${formatINR(b.videoEditingCharge)}\n`;
  text += `  * Pendrives: ${formatINR(b.pendriveCharge)}\n`;

  if ((b.customExpenses || []).length > 0) {
    text += `- Custom Expenses: ${formatINR(stats.customExpense)}\n`;
    b.customExpenses.forEach((c) => {
      text += `  * ${c.name || "Misc"}: ${formatINR(c.charge)}\n`;
    });
  }
  text += `===================================`;
  return text;
}

export function formatCustomerPackageText(b, fin) {
  const stats = fin || calculateBudgetFinancials(b);
  const clientName = (b.clientName || "Wedding Couple").trim();
  const dateStr = b.date ? formatEventDate(b.date) : "Wedding Date";
  const locationVal = (b.location || "Wedding Venue").trim();

  const deliverables = [];
  (b.eventsList || []).forEach((ev) => {
    if (ev.name && ev.name.trim()) {
      const fd = formatEventDate(ev.date);
      deliverables.push(fd ? `${ev.name.trim()} (${fd})` : ev.name.trim());
    }
  });

  const photoCount = (b.photographers || []).length;
  if (photoCount > 0) deliverables.push(`${photoCount} Photographer Setup`);

  const videoCount = (b.videographers || []).length;
  if (videoCount > 0) deliverables.push(`${videoCount} Videographer Setup`);

  if (Number(b.droneCharge) > 0) {
    deliverables.push("Aerial Drone Cinematography (4K UHD)");
  }
  if (b.includeHdHighlight !== false) deliverables.push("Highlights Video");
  if (b.includeFullHd !== false) deliverables.push("Full HD Wedding Video");
  if (b.includeReel !== false) deliverables.push("Wedding Reel");

  if (stats.stdExpense > 0) {
    let stdDetail = "Pre-Wedding Save the Date Shoot (Photo & Video)";
    if (Number(b.stdPhotoQty) > 0) {
      stdDetail += ` with ${b.stdPhotoQty} Edited Photos`;
    }
    deliverables.push(stdDetail);
  }

  if (Number(b.albumQty) > 0) {
    deliverables.push(
      `${b.albumQty === 1 ? "One" : b.albumQty} ${(Number(b.albumLeafs) || 0) * 2} Pages Premium Album`
    );
  }

  if (b.include2Frames !== false) deliverables.push("2 Wall Frames");

  (b.frames || []).forEach((f) => {
    if (Number(f.qty) > 0) {
      deliverables.push(
        `${f.qty} Premium Photo Frame${Number(f.qty) > 1 ? "s" : ""} (${f.size})`
      );
    }
  });

  if (Number(b.videoEditingCharge) > 0) {
    deliverables.push("Cinematic Wedding Film Editing & Teaser Video");
  }
  if (Number(b.pendriveCharge) > 0) {
    deliverables.push("Edited Photos & High-speed Pendrive");
  }

  if (deliverables.length === 0) {
    deliverables.push("Professional Photography & Cinematic Video Coverage");
    deliverables.push("High-Resolution Digital Image Delivery");
  }

  let text = `✨ *WEDDING PHOTOGRAPHY & FILMS PACKAGE* ✨\n`;
  text += `-------------------------------------------\n`;
  text += `*Couple:* ${clientName}\n`;
  text += `*Date:* ${dateStr}\n`;
  text += `*Location:* ${locationVal}\n\n`;
  text += `*What's Included in Your Package:*\n`;
  deliverables.forEach((item) => {
    text += `✓ ${item}\n`;
  });
  text += `\n*Total Investment:* ${formatINR(stats.packagePrice)}\n`;
  text += `-------------------------------------------\n`;
  text += `_Thank you for letting us tell your love story. We capture memories to cherish forever._`;
  return text;
}
