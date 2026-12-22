import React, { useState, useRef } from "react";
import {
  Plus,
  Trash2,
  Edit3,
  Save,
  X,
  Camera,
  Video,
  BookOpen,
  Search,
  Download,
  Heart,
  Printer,
  Coins,
  Sliders,
  ArrowLeft,
  Copy,
  Settings,
  Upload,
  Sparkles,
  Calendar,
  FileText,
  ArrowUp,
  ArrowDown,
  Check,
  Layout,
  ChevronRight,
  ChevronLeft,
  RefreshCw
} from "lucide-react";
import {
  generateId,
  formatINR,
  formatEventDate,
  calculateBudgetFinancials,
  ensureCrewHaveEventIds,
  formatBudgetSummaryText,
  formatCustomerPackageText,
  DEFAULT_STUDIO_RATES,
  getCrewRatePresets,
  getDefaultCrewRate
} from "../../utils/budgetHelpers";
import { exportElementsToA4Pdf } from "../../utils/pdfExporter";

const createInitialWizardState = (settings, mode = "track") => ({
  mode,
  step: 1,
  priceManuallyEdited: false,
  clientName: "",
  location: "",
  packagePrice: "",
  travelCharge: "",
  travelPaidByCustomer: false,
  stayExpense: 0,
  foodExpense: 0,
  eventsList: [],
  includeStd: false,
  stdPhotoCharge: settings?.stdPhotoCharge ?? DEFAULT_STUDIO_RATES.stdPhotoCharge,
  stdPhotoIsMe: false,
  stdVideoCharge: settings?.stdVideoCharge ?? DEFAULT_STUDIO_RATES.stdVideoCharge,
  stdVideoIsMe: false,
  stdPerPhotoCharge: settings?.stdPerPhotoCharge ?? DEFAULT_STUDIO_RATES.stdPerPhotoCharge,
  stdPhotoQty: 0,
  stdEditingCharge: 0,
  photographers: [],
  videographers: [],
  droneCharge: 0,
  albumQty: 1,
  albumCoverCharge: settings?.albumCoverCharge ?? DEFAULT_STUDIO_RATES.albumCoverCharge,
  albumLeafs: 30,
  albumLeafCharge: settings?.albumLeafCharge ?? DEFAULT_STUDIO_RATES.albumLeafCharge,
  albumDesigningCharge: settings?.albumDesigningCharge ?? DEFAULT_STUDIO_RATES.albumDesigningCharge,
  frameQty: 2,
  frameCharge: settings?.frame12x18Charge ?? DEFAULT_STUDIO_RATES.frame12x18Charge,
  reelCharge: settings?.reelCharge ?? DEFAULT_STUDIO_RATES.reelCharge,
  videoEditingCharge: settings?.videoEditingCharge ?? DEFAULT_STUDIO_RATES.videoEditingCharge,
  pendriveCharge: settings?.pendriveCharge ?? DEFAULT_STUDIO_RATES.pendriveCharge
});

export default function AdminDreamwedOffice({
  officeBudgets,
  officeSettings,
  officeSyncStatus = "idle",
  onSyncNow,
  selectedBudget,
  setSelectedBudget,
  saveOfficeBudgetAPI,
  deleteOfficeBudgetAPI,
  saveOfficeSettingsAPI,
  handleOpenProposalFromBudget,
  handleDuplicateBudget,
  handleExportBudgets,
  handleImportBudgets,
  onSwitchTab
}) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [editorTab, setEditorTab] = useState("basics");
  const [targetMarginPct, setTargetMarginPct] = useState(35);

  // Modals
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [draftSettings, setDraftSettings] = useState(officeSettings);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizard, setWizard] = useState(() => createInitialWizardState(officeSettings, "track"));

  // Copy feedback & submission guards
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedPackage, setCopiedPackage] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);
  const [wizardSubmitting, setWizardSubmitting] = useState(false);

  // PDF Report Modal
  const [reportBudget, setReportBudget] = useState(null);
  const [generatingReportPdf, setGeneratingReportPdf] = useState(false);
  const reportContainerRef = useRef(null);

  // Helpers
  const updateField = (field, val) => {
    setSelectedBudget((prev) => ({ ...prev, [field]: val }));
  };

  const openEditorFor = (budget) => {
    const normalized = ensureCrewHaveEventIds(JSON.parse(JSON.stringify(budget)));
    setSelectedBudget(normalized);
    setEditorTab("basics");
  };

  const handleSaveActive = async (budgetToSave = selectedBudget) => {
    if (!budgetToSave) return;
    setSavingBudget(true);
    try {
      await saveOfficeBudgetAPI(budgetToSave);
      setSelectedBudget(null);
      alert("✨ Wedding Budget Planner saved successfully!");
    } finally {
      setSavingBudget(false);
    }
  };

  const handleOpenProposalAndSave = () => {
    if (!selectedBudget) return;
    // Open proposal synchronously inside click gesture so mobile/desktop browsers never block the tab,
    // while saving optimistically to localStorage and pushing to cloud in background.
    handleOpenProposalFromBudget(selectedBudget);
    saveOfficeBudgetAPI(selectedBudget).catch((err) => {
      console.warn("Background cloud save failed when opening proposal:", err);
    });
  };

  // Event schedule operations (with Move Up / Move Down)
  const addEventRow = () => {
    const updated = [...(selectedBudget.eventsList || [])];
    updated.push({ id: generateId(), name: "", date: "" });
    setSelectedBudget({ ...selectedBudget, eventsList: updated });
  };

  const updateEventRow = (index, field, val) => {
    const updated = [...(selectedBudget.eventsList || [])];
    updated[index] = { ...updated[index], [field]: val };
    setSelectedBudget({ ...selectedBudget, eventsList: updated });
  };

  const moveEventRow = (index, direction) => {
    const list = [...(selectedBudget.eventsList || [])];
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    setSelectedBudget({ ...selectedBudget, eventsList: list });
  };

  const removeEventRow = (index) => {
    const list = selectedBudget.eventsList || [];
    const removed = list[index];
    const updated = list.filter((_, idx) => idx !== index);
    const nextPhotos = removed
      ? (selectedBudget.photographers || []).filter((p) => p.eventId !== removed.id)
      : selectedBudget.photographers || [];
    const nextVideos = removed
      ? (selectedBudget.videographers || []).filter((v) => v.eventId !== removed.id)
      : selectedBudget.videographers || [];
    setSelectedBudget({
      ...selectedBudget,
      eventsList: updated,
      photographers: nextPhotos,
      videographers: nextVideos
    });
  };

  // Crew & item operations
  const addCrewForEvent = (listType, eventId, eventName) => {
    const list = [...(selectedBudget[listType] || [])];
    const countForEvt = list.filter((m) =>
      eventId === "general" ? !m.eventId : m.eventId === eventId
    ).length;
    const roleLabel = listType === "photographers" ? "Photographer" : "Videographer";
    const defaultName =
      eventId === "general"
        ? `${roleLabel} #${countForEvt + 1}`
        : `${roleLabel} #${countForEvt + 1} (${eventName})`;
    const defaultRate = getDefaultCrewRate(
      eventName,
      listType === "photographers" ? "photo" : "video",
      officeSettings
    );

    list.push({
      id: generateId(),
      name: defaultName,
      charge: defaultRate,
      isMe: false,
      eventId: eventId === "general" ? "" : eventId
    });
    setSelectedBudget({ ...selectedBudget, [listType]: list });
  };

  const updateListItemById = (listType, id, field, val) => {
    const updated = (selectedBudget[listType] || []).map((item) =>
      item.id === id ? { ...item, [field]: val } : item
    );
    setSelectedBudget({ ...selectedBudget, [listType]: updated });
  };

  const moveCrewWithinEvent = (listType, id, eventId, direction) => {
    const all = [...(selectedBudget[listType] || [])];
    const matchingIndices = [];
    all.forEach((m, idx) => {
      const belongs = eventId === "general" ? !m.eventId : m.eventId === eventId;
      if (belongs) matchingIndices.push(idx);
    });
    const posInGroup = matchingIndices.findIndex((idx) => all[idx].id === id);
    const targetGroupPos = posInGroup + direction;
    if (posInGroup < 0 || targetGroupPos < 0 || targetGroupPos >= matchingIndices.length) {
      return;
    }
    const idxA = matchingIndices[posInGroup];
    const idxB = matchingIndices[targetGroupPos];
    [all[idxA], all[idxB]] = [all[idxB], all[idxA]];
    setSelectedBudget({ ...selectedBudget, [listType]: all });
  };

  const removeListItemById = (listType, id) => {
    const updated = (selectedBudget[listType] || []).filter((item) => item.id !== id);
    setSelectedBudget({ ...selectedBudget, [listType]: updated });
  };

  const addSimpleItem = (listType) => {
    const updated = [...(selectedBudget[listType] || [])];
    if (listType === "frames") {
      updated.push({
        id: generateId(),
        size: "12x18",
        qty: 2,
        charge: Number(officeSettings?.frame12x18Charge ?? DEFAULT_STUDIO_RATES.frame12x18Charge)
      });
    } else if (listType === "customExpenses") {
      updated.push({ id: generateId(), name: "Add-on Expense", charge: 1000 });
    }
    setSelectedBudget({ ...selectedBudget, [listType]: updated });
  };

  // Wizard handlers
  const openWizard = (mode = "track") => {
    setWizard(createInitialWizardState(officeSettings, mode));
    setWizardOpen(true);
  };

  const setWizardEventCount = (countVal) => {
    const count = Math.max(0, Math.min(12, parseInt(countVal, 10) || 0));
    const current = [...wizard.eventsList];
    while (current.length < count) {
      current.push({ id: generateId(), name: "", date: "" });
    }
    const sliced = current.slice(0, count);
    setWizard((prev) => ({ ...prev, eventsList: sliced }));
  };

  const ensureWizardCrewDefaults = (w) => {
    const events = w.eventsList.filter((e) => e.name && e.name.trim());
    const sections =
      events.length > 0 ? events : [{ id: "general", name: "General Coverage", date: "" }];
    const validIds = new Set(sections.map((s) => s.id));

    let nextPhotos = w.photographers.filter((p) => validIds.has(p.eventId));
    let nextVideos = w.videographers.filter((v) => validIds.has(v.eventId));

    sections.forEach((ev) => {
      if (!nextPhotos.some((p) => p.eventId === ev.id)) {
        nextPhotos.push({
          id: generateId(),
          eventId: ev.id,
          name:
            ev.id === "general"
              ? "Photographer #1"
              : `Photographer #1 (${ev.name.trim()})`,
          charge: getDefaultCrewRate(ev.name, "photo", officeSettings),
          isMe: false
        });
      }
      if (!nextVideos.some((v) => v.eventId === ev.id)) {
        nextVideos.push({
          id: generateId(),
          eventId: ev.id,
          name:
            ev.id === "general"
              ? "Videographer #1"
              : `Videographer #1 (${ev.name.trim()})`,
          charge: getDefaultCrewRate(ev.name, "video", officeSettings),
          isMe: false
        });
      }
    });

    return {
      ...w,
      photographers: nextPhotos,
      videographers: nextVideos
    };
  };

  const computeWizardExpenseAndSuggested = (w) => {
    const travel = Number(w.travelCharge) || 0;
    const stay = Number(w.stayExpense) || 0;
    const food = Number(w.foodExpense) || 0;
    const logistics = (w.travelPaidByCustomer ? 0 : travel) + stay + food;

    const crew =
      (Number(w.droneCharge) || 0) +
      w.photographers.reduce((s, p) => s + (Number(p.charge) || 0), 0) +
      w.videographers.reduce((s, v) => s + (Number(v.charge) || 0), 0);

    const std = w.includeStd
      ? (Number(w.stdPhotoCharge) || 0) +
        (Number(w.stdVideoCharge) || 0) +
        (Number(w.stdPhotoQty) || 0) * (Number(w.stdPerPhotoCharge) || 0) +
        (Number(w.stdEditingCharge) || 0)
      : 0;

    const albums =
      (Number(w.albumQty) || 0) *
      ((Number(w.albumCoverCharge) || 0) +
        (Number(w.albumLeafs) || 0) *
          ((Number(w.albumLeafCharge) || 0) + (Number(w.albumDesigningCharge) || 0)));

    const frames = (Number(w.frameQty) || 0) * (Number(w.frameCharge) || 0);
    const reel = Number(w.reelCharge) || 0;
    const media = (Number(w.videoEditingCharge) || 0) + (Number(w.pendriveCharge) || 0);
    const totalExpense = logistics + crew + std + albums + frames + reel + media;
    const suggestedPrice = Math.round(totalExpense / (1 - 0.35));
    return { totalExpense, suggestedPrice };
  };

  const handleWizardNext = () => {
    if (wizard.step === 1) {
      if (!wizard.clientName.trim() || !wizard.location.trim()) {
        alert("Please enter both Client Name and Event Venue / Location.");
        return;
      }
      if (wizard.mode === "track" && (!wizard.packagePrice || Number(wizard.packagePrice) <= 0)) {
        alert("Please enter the Total Package Price.");
        return;
      }
      const prepared = ensureWizardCrewDefaults(wizard);
      setWizard({ ...prepared, step: 2 });
      return;
    }

    if (wizard.step === 3 && wizard.mode === "create" && !wizard.priceManuallyEdited) {
      const { suggestedPrice } = computeWizardExpenseAndSuggested(wizard);
      setWizard((prev) => ({
        ...prev,
        step: 4,
        packagePrice: String(suggestedPrice)
      }));
      return;
    }

    if (wizard.step < 4) {
      setWizard((prev) => ({ ...prev, step: prev.step + 1 }));
    }
  };

  const handleWizardSubmit = async (e) => {
    e.preventDefault();
    if (wizardSubmitting) return;
    setWizardSubmitting(true);
    try {
      const cleanedEvents = wizard.eventsList
        .filter((ev) => ev.name && ev.name.trim())
        .map((ev) => ({ ...ev, name: ev.name.trim() }));

      const validEventIds = new Set(cleanedEvents.map((ev) => ev.id));
      const photographers = wizard.photographers.map((p) => ({
        id: p.id || generateId(),
        name: p.name,
        charge: Number(p.charge) || 0,
        isMe: !!p.isMe,
        eventId: validEventIds.has(p.eventId) ? p.eventId : cleanedEvents[0]?.id || ""
      }));
      const videographers = wizard.videographers.map((v) => ({
        id: v.id || generateId(),
        name: v.name,
        charge: Number(v.charge) || 0,
        isMe: !!v.isMe,
        eventId: validEventIds.has(v.eventId) ? v.eventId : cleanedEvents[0]?.id || ""
      }));

      const { suggestedPrice } = computeWizardExpenseAndSuggested(wizard);
      const finalPrice =
        wizard.mode === "create" && !wizard.packagePrice
          ? suggestedPrice
          : Number(wizard.packagePrice) || 0;

      const newBudget = {
        id: generateId(),
        clientName: wizard.clientName.trim(),
        date: cleanedEvents[0]?.date || "",
        location: wizard.location.trim(),
        packagePrice: finalPrice,
        travelCharge: Number(wizard.travelCharge) || 0,
        travelPaidByCustomer: !!wizard.travelPaidByCustomer,
        stayExpense: Number(wizard.stayExpense) || 0,
        foodExpense: Number(wizard.foodExpense) || 0,
        budgetMode: "standard",
        targetProfit: 0,
        photographers,
        videographers,
        droneCharge: Number(wizard.droneCharge) || 0,
        stdPhotoCharge: wizard.includeStd ? Number(wizard.stdPhotoCharge) || 0 : 0,
        stdPhotoIsMe: wizard.includeStd ? !!wizard.stdPhotoIsMe : false,
        stdVideoCharge: wizard.includeStd ? Number(wizard.stdVideoCharge) || 0 : 0,
        stdVideoIsMe: wizard.includeStd ? !!wizard.stdVideoIsMe : false,
        stdPerPhotoCharge: wizard.includeStd ? Number(wizard.stdPerPhotoCharge) || 0 : 0,
        stdPhotoQty: wizard.includeStd ? parseInt(wizard.stdPhotoQty, 10) || 0 : 0,
        stdEditingCharge: wizard.includeStd ? Number(wizard.stdEditingCharge) || 0 : 0,
        albumQty: parseInt(wizard.albumQty, 10) || 0,
        albumCoverCharge: Number(wizard.albumCoverCharge) || 0,
        albumLeafs: parseInt(wizard.albumLeafs, 10) || 0,
        albumLeafCharge: Number(wizard.albumLeafCharge) || 0,
        albumDesigningCharge: Number(wizard.albumDesigningCharge) || 0,
        frames:
          (parseInt(wizard.frameQty, 10) || 0) > 0
            ? [
                {
                  id: generateId(),
                  size: "12x18",
                  qty: parseInt(wizard.frameQty, 10) || 2,
                  charge: Number(wizard.frameCharge) || 0
                }
              ]
            : [],
        customExpenses:
          (Number(wizard.reelCharge) || 0) > 0
            ? [{ id: generateId(), name: "1 Reel", charge: Number(wizard.reelCharge) }]
            : [],
        eventsList: cleanedEvents,
        videoEditingCharge: Number(wizard.videoEditingCharge) || 0,
        pendriveCharge: Number(wizard.pendriveCharge) || 0,
        includeHdHighlight: true,
        includeReel: true,
        includeFullHd: true,
        include2Frames: true,
        createdAt: new Date().toISOString()
      };

      setWizardOpen(false);
      openEditorFor(newBudget);
      await saveOfficeBudgetAPI(newBudget);
    } finally {
      setWizardSubmitting(false);
    }
  };

  // Report PDF Export
  const handleDownloadReportPdf = async () => {
    if (!reportContainerRef.current || !reportBudget) return;
    setGeneratingReportPdf(true);
    try {
      const safeName = (reportBudget.clientName || "Budget").replace(/[^a-zA-Z0-9_-]+/g, "_");
      await exportElementsToA4Pdf({
        elements: [reportContainerRef.current],
        filename: `Dreamwed_Budget_Report_${safeName}.pdf`,
        backgroundColor: "#ffffff",
        fixedPageHeight: false
      });
    } catch (err) {
      console.error("Budget Report PDF export failed:", err);
      window.print();
    } finally {
      setGeneratingReportPdf(false);
    }
  };

  // KPI Aggregates
  let totalRev = 0;
  let totalExp = 0;
  let totalProf = 0;
  officeBudgets.forEach((b) => {
    const fin = calculateBudgetFinancials(b);
    totalRev += fin.packagePrice;
    totalExp += fin.totalExpense;
    totalProf += fin.netProfit;
  });
  const avgMargin = totalRev > 0 ? Math.round((totalProf / totalRev) * 100) : 0;

  const filteredBudgets = officeBudgets
    .filter(
      (b) =>
        (b.clientName || "").toLowerCase().includes(search.toLowerCase()) ||
        (b.location || "").toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (sortBy === "newest") return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      if (sortBy === "oldest") return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      const fa = calculateBudgetFinancials(a);
      const fb = calculateBudgetFinancials(b);
      if (sortBy === "revenue-high") return fb.packagePrice - fa.packagePrice;
      if (sortBy === "profit-high") return fb.netProfit - fa.netProfit;
      if (sortBy === "margin-high") return fb.marginPercent - fa.marginPercent;
      return 0;
    });

  return (
    <div className="space-y-6 text-left office-theme-container bg-[#0b0f19] p-4 sm:p-8 rounded-2xl sm:rounded-[32px] border border-zinc-800/40">
      {/* Header Hub Bar */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2
              style={{ fontFamily: "'Cormorant Garamond', serif" }}
              className="text-2xl sm:text-3xl text-white font-light"
            >
              Dreamwed <span className="italic font-serif text-[#b4975a]">Office</span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#b4975a]/15 border border-[#b4975a]/30 text-[#d4af37] text-[10px] font-bold uppercase tracking-wider">
              {officeBudgets.length} Budgets
            </span>
            {typeof onSyncNow === "function" && (
              <button
                type="button"
                onClick={onSyncNow}
                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all ${
                  officeSyncStatus === "synced"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                    : officeSyncStatus === "syncing"
                    ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
                    : "bg-zinc-900 border-zinc-700 text-zinc-300 hover:text-white"
                }`}
                title="Sync Dreamwed Office budgets with Cloud & Desktop"
              >
                <RefreshCw
                  size={10}
                  className={officeSyncStatus === "syncing" ? "animate-spin" : ""}
                />
                <span>
                  {officeSyncStatus === "syncing"
                    ? "Syncing..."
                    : officeSyncStatus === "synced"
                    ? "Cloud Synced"
                    : "Sync Now"}
                </span>
              </button>
            )}
          </div>
          <p className="text-zinc-500 text-[11px] font-light mt-1">
            Studio wedding budget manager, crew planner, Save the Date &amp; instant proposal/PDF studio.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
          {!selectedBudget ? (
            <>
              <button
                onClick={() => openWizard("create")}
                className="bg-zinc-900 hover:bg-zinc-800 text-amber-300 font-bold py-2.5 px-3 sm:px-4 rounded-xl text-[11px] sm:text-xs border border-[#b4975a]/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sliders size={14} className="shrink-0" />
                <span className="truncate">Custom Package</span>
              </button>
              <button
                onClick={() => openWizard("track")}
                className="bg-[#b4975a] hover:bg-[#c5ab73] text-zinc-950 font-bold py-2.5 px-3 sm:px-4 rounded-xl text-[11px] sm:text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-[#b4975a]/15"
              >
                <Plus size={14} className="shrink-0" />
                <span className="truncate">Track Budget</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => handleSaveActive()}
              disabled={savingBudget}
              className="col-span-2 sm:col-span-1 bg-green-600 hover:bg-green-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-green-600/15"
            >
              <Save size={14} /> {savingBudget ? "Saving..." : "Save Budget Changes"}
            </button>
          )}

          <button
            onClick={() => {
              setDraftSettings(officeSettings);
              setShowSettingsModal(true);
            }}
            className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold py-2.5 px-3 rounded-xl text-[11px] sm:text-xs border border-zinc-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Settings size={14} className="text-[#b4975a] shrink-0" />
            <span className="truncate">Defaults</span>
          </button>
          <button
            onClick={handleExportBudgets}
            className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold py-2.5 px-3 rounded-xl text-[11px] sm:text-xs border border-zinc-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download size={14} className="shrink-0" />
            <span className="truncate">Export</span>
          </button>
          <label className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold py-2.5 px-3 rounded-xl text-[11px] sm:text-xs border border-zinc-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer select-none">
            <Upload size={14} className="shrink-0" />
            <span className="truncate">Import JSON</span>
            <input type="file" accept=".json" onChange={handleImportBudgets} className="hidden" />
          </label>
          {typeof onSwitchTab === "function" && (
            <button
              onClick={() => onSwitchTab("invoice-studio")}
              className="bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-bold py-2.5 px-3 rounded-xl text-[11px] sm:text-xs border border-zinc-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText size={14} className="text-[#b4975a] shrink-0" />
              <span className="truncate">Invoices</span>
            </button>
          )}
        </div>
      </div>

      {/* DASHBOARD VIEW */}
      {!selectedBudget ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 sm:p-5 relative overflow-hidden">
              <span className="text-zinc-500 text-[9px] sm:text-[10px] uppercase font-bold tracking-wider block">
                Total Revenue
              </span>
              <h4
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
                className="text-xl sm:text-2xl text-[#b4975a] font-light mt-1 truncate"
              >
                {formatINR(totalRev)}
              </h4>
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 sm:p-5 relative overflow-hidden">
              <span className="text-zinc-500 text-[9px] sm:text-[10px] uppercase font-bold tracking-wider block">
                Total Expenses
              </span>
              <h4
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
                className="text-xl sm:text-2xl text-red-400 font-light mt-1 truncate"
              >
                {formatINR(totalExp)}
              </h4>
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 sm:p-5 relative overflow-hidden">
              <span className="text-zinc-500 text-[9px] sm:text-[10px] uppercase font-bold tracking-wider block">
                Total Net Profit
              </span>
              <h4
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
                className="text-xl sm:text-2xl text-green-400 font-light mt-1 truncate"
              >
                {formatINR(totalProf)}
              </h4>
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 sm:p-5 relative overflow-hidden">
              <span className="text-zinc-500 text-[9px] sm:text-[10px] uppercase font-bold tracking-wider block">
                Avg Margin
              </span>
              <h4
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
                className="text-xl sm:text-2xl text-white font-light mt-1"
              >
                {avgMargin}%
              </h4>
            </div>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-zinc-950 border border-zinc-800 p-3.5 sm:p-4 rounded-2xl">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder="Search events, clients, locations..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
              />
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="text-zinc-500 text-[10px] uppercase font-bold tracking-wider whitespace-nowrap">
                Sort By
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 sm:px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none cursor-pointer flex-1 sm:flex-initial"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="revenue-high">Revenue: High to Low</option>
                <option value="profit-high">Profit: High to Low</option>
                <option value="margin-high">Margin %: High to Low</option>
              </select>
            </div>
          </div>

          {/* Events Cards Grid */}
          {filteredBudgets.length === 0 ? (
            <div className="text-center py-14 px-4 border border-zinc-800 rounded-[24px] text-zinc-400 space-y-3 bg-zinc-950/30">
              <p className="text-xs font-light">No wedding budgets match your filter.</p>
              <button
                onClick={() => openWizard("track")}
                className="bg-[#b4975a] hover:bg-[#c5ab73] text-zinc-950 font-bold py-2.5 px-5 rounded-xl text-xs transition-all inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus size={14} /> Track Budget Now
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
              {filteredBudgets.map((b) => {
                const fin = calculateBudgetFinancials(b);
                const marginText =
                  fin.marginPercent >= 40
                    ? "High Margin"
                    : fin.marginPercent >= 20
                    ? "Healthy"
                    : fin.marginPercent > 0
                    ? "Low Margin"
                    : fin.marginPercent === 0
                    ? "Break Even"
                    : "Loss Alert";
                const marginColor =
                  fin.marginPercent >= 40
                    ? "bg-green-500/10 text-green-400 border border-green-500/20"
                    : fin.marginPercent >= 20
                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                    : "bg-red-500/10 text-red-400 border border-red-500/20";

                return (
                  <div
                    key={b.id}
                    className="bg-zinc-950 border border-zinc-800 p-4 sm:p-5 rounded-2xl space-y-4 text-left relative overflow-hidden flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="font-bold text-white text-base truncate pr-1">
                          {b.clientName || "Unnamed Client"}
                        </h3>
                        <span
                          className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase tracking-wider shrink-0 ${marginColor}`}
                        >
                          {marginText}
                        </span>
                      </div>
                      <p className="text-zinc-500 text-xs flex items-center gap-1.5 flex-wrap">
                        <Calendar size={12} className="text-zinc-600 shrink-0" />
                        <span>{formatEventDate(b.date) || b.date || "TBD Date"}</span>
                        <span>&bull;</span>
                        <span className="truncate">{b.location || "Venue TBD"}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 border-y border-zinc-900 py-3 text-xs select-none">
                      <div>
                        <span className="text-zinc-500 block text-[9px] uppercase tracking-wider font-bold">
                          Revenue
                        </span>
                        <span className="text-white font-bold block mt-0.5 truncate">
                          {formatINR(fin.packagePrice)}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block text-[9px] uppercase tracking-wider font-bold">
                          Expenses
                        </span>
                        <span className="text-red-400 font-bold block mt-0.5 truncate">
                          {formatINR(fin.totalExpense)}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block text-[9px] uppercase tracking-wider font-bold">
                          Net Profit
                        </span>
                        <span className="text-green-400 font-bold block mt-0.5 truncate">
                          {formatINR(fin.netProfit)} ({fin.marginPercent}%)
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        onClick={() => openEditorFor(b)}
                        className="flex-1 min-w-[110px] bg-zinc-900 hover:bg-zinc-800 text-white font-bold py-2 px-3 rounded-xl text-xs border border-zinc-800 transition-all text-center cursor-pointer"
                      >
                        Edit Planner
                      </button>
                      <button
                        onClick={() => handleOpenProposalFromBudget(b)}
                        className="bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-bold py-2 px-3 rounded-xl text-xs transition-all flex items-center gap-1 cursor-pointer"
                        title="Open & Edit Proposal"
                      >
                        <Layout size={12} /> Proposal
                      </button>
                      <button
                        onClick={() => setReportBudget(b)}
                        className="bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 p-2 rounded-xl transition-all cursor-pointer"
                        title="PDF Budget Report"
                      >
                        <Printer size={13} />
                      </button>
                      <button
                        onClick={() => handleDuplicateBudget(b)}
                        className="bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800 p-2 rounded-xl transition-all cursor-pointer"
                        title="Duplicate"
                      >
                        <Copy size={13} />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete budget for "${b.clientName}"?`)) {
                            deleteOfficeBudgetAPI(b.id);
                          }
                        }}
                        className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 p-2 rounded-xl transition-all cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* SPLIT-SCREEN WORKSPACE EDITOR */
        (() => {
          const fin = calculateBudgetFinancials(selectedBudget);
          const marginBadgeText =
            fin.marginPercent >= 40
              ? "High Margin"
              : fin.marginPercent >= 20
              ? "Healthy Margin"
              : fin.marginPercent > 0
              ? "Low Margin"
              : fin.marginPercent === 0
              ? "Break Even"
              : "Loss Alert";
          const marginBadgeClass =
            fin.marginPercent >= 40
              ? "text-green-400 border-green-500/30 bg-green-500/10"
              : fin.marginPercent >= 20
              ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
              : "text-red-400 border-red-500/30 bg-red-500/10";

          const suggestedPrice =
            fin.totalExpense > 0
              ? Math.round(fin.totalExpense / (1 - targetMarginPct / 100))
              : 0;

          const circumference = 2 * Math.PI * 64; // ~402
          const clampedPct = Math.max(0, Math.min(100, fin.marginPercent));
          const dashOffset = circumference - (clampedPct / 100) * circumference;

          const eventsList = selectedBudget.eventsList || [];
          const crewSections =
            eventsList.length > 0
              ? eventsList
              : [{ id: "general", name: "General Coverage", date: "" }];

          return (
            <div className="space-y-5">
              {/* Editor Top Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-950 border border-zinc-800 p-4 rounded-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => setSelectedBudget(null)}
                    className="bg-zinc-900 hover:bg-zinc-800 text-white p-2 rounded-xl border border-zinc-800 transition-all cursor-pointer shrink-0"
                    title="Back to Dashboard"
                  >
                    <ArrowLeft size={15} />
                  </button>
                  <div className="min-w-0">
                    <h3 className="font-bold text-white text-sm truncate">
                      {selectedBudget.clientName || "Editing Wedding"}
                    </h3>
                    <p className="text-zinc-500 text-[11px] truncate">
                      {selectedBudget.location || "Venue TBD"} &bull;{" "}
                      {formatEventDate(selectedBudget.date) || "Date TBD"}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:flex items-center gap-2 w-full sm:w-auto">
                  <button
                    onClick={handleOpenProposalAndSave}
                    className="bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 font-bold py-2 px-3 rounded-xl text-[11px] sm:text-xs border border-amber-500/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Layout size={13} /> Proposal
                  </button>
                  <button
                    onClick={() => setReportBudget(selectedBudget)}
                    className="bg-zinc-900 hover:bg-zinc-800 text-white font-bold py-2 px-3 rounded-xl text-[11px] sm:text-xs border border-zinc-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer size={13} /> PDF
                  </button>
                  <button
                    onClick={() => handleSaveActive()}
                    className="bg-[#b4975a] hover:bg-[#c5ab73] text-zinc-950 font-bold py-2 px-3 rounded-xl text-[11px] sm:text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Save size={13} /> Save
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* LEFT COLUMN: MULTI-TAB INPUTS */}
                <div className="lg:col-span-2 bg-zinc-950 border border-zinc-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-6">
                  {/* Responsive Horizontal Scroll Tab Nav */}
                  <div className="flex border-b border-zinc-800 pb-1 gap-1 overflow-x-auto whitespace-nowrap select-none">
                    {[
                      { id: "basics", label: "Basics & Travel" },
                      { id: "crew", label: "Media Crew" },
                      { id: "std", label: "Save the Date" },
                      { id: "albums", label: "Albums & Frames" },
                      { id: "outputs", label: "Media Outputs" }
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          if (t.id === "crew") {
                            setSelectedBudget((prev) => ensureCrewHaveEventIds(prev));
                          }
                          setEditorTab(t.id);
                        }}
                        className={`px-3.5 sm:px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer ${
                          editorTab === t.id
                            ? "border-[#b4975a] text-[#b4975a]"
                            : "border-transparent text-zinc-500 hover:text-zinc-300"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {/* TAB: BASICS & TRAVEL */}
                  {editorTab === "basics" && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Budgeting Mode
                          </label>
                          <select
                            value={selectedBudget.budgetMode || "standard"}
                            onChange={(e) => updateField("budgetMode", e.target.value)}
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full cursor-pointer"
                          >
                            <option value="standard">Standard (Input Revenue)</option>
                            <option value="inverse">Inverse (Input Target Profit)</option>
                          </select>
                        </div>

                        {selectedBudget.budgetMode === "inverse" ? (
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                              Target Net Profit (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.targetProfit || 0}
                              onChange={(e) =>
                                updateField("targetProfit", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                              Total Package Price (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.packagePrice || 0}
                              onChange={(e) =>
                                updateField("packagePrice", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                          Client / Couple Name
                        </label>
                        <input
                          type="text"
                          value={selectedBudget.clientName || ""}
                          onChange={(e) => updateField("clientName", e.target.value)}
                          className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Location / Venue
                          </label>
                          <input
                            type="text"
                            value={selectedBudget.location || ""}
                            onChange={(e) => updateField("location", e.target.value)}
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Main Event Date
                          </label>
                          <input
                            type="date"
                            value={selectedBudget.date || ""}
                            onChange={(e) => updateField("date", e.target.value)}
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                        </div>
                      </div>

                      <div className="border-t border-zinc-800 pt-4 space-y-4">
                        <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                          Logistics &amp; Travel Expenses
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                              Travel Charge (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.travelCharge || 0}
                              onChange={(e) =>
                                updateField("travelCharge", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                            <label className="flex items-center gap-2 mt-1 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={!!selectedBudget.travelPaidByCustomer}
                                onChange={(e) =>
                                  updateField("travelPaidByCustomer", e.target.checked)
                                }
                                className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                              />
                              <span className="text-[10px] text-zinc-400">Paid by client</span>
                            </label>
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                              Stay / Accommodation (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.stayExpense || 0}
                              onChange={(e) =>
                                updateField("stayExpense", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                              Food / Meals (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.foodExpense || 0}
                              onChange={(e) =>
                                updateField("foodExpense", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Events Schedule with Move Up / Move Down */}
                      <div className="border-t border-zinc-800 pt-4 space-y-3">
                        <div className="flex justify-between items-center gap-2">
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                            Events Schedule &amp; Coverage
                          </h4>
                          <button
                            onClick={addEventRow}
                            className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold py-1.5 px-3 rounded-lg text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <Plus size={11} /> Add Event
                          </button>
                        </div>

                        <div className="space-y-2.5">
                          {eventsList.map((ev, index) => (
                            <div
                              key={ev.id || index}
                              className="flex flex-col sm:flex-row gap-2 sm:items-center bg-zinc-900/30 p-2.5 rounded-xl border border-zinc-800/80"
                            >
                              <input
                                type="text"
                                value={ev.name}
                                onChange={(e) => updateEventRow(index, "name", e.target.value)}
                                placeholder="e.g. Haldi, Wedding Ceremony"
                                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none flex-1"
                              />
                              <div className="flex items-center gap-2">
                                <input
                                  type="date"
                                  value={ev.date || ""}
                                  onChange={(e) => updateEventRow(index, "date", e.target.value)}
                                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none flex-1 sm:w-36"
                                />
                                <button
                                  type="button"
                                  onClick={() => moveEventRow(index, -1)}
                                  disabled={index === 0}
                                  className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-30 cursor-pointer"
                                  title="Move Up"
                                >
                                  <ArrowUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveEventRow(index, 1)}
                                  disabled={index === eventsList.length - 1}
                                  className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-30 cursor-pointer"
                                  title="Move Down"
                                >
                                  <ArrowDown size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeEventRow(index)}
                                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 p-2 rounded-lg transition-all cursor-pointer"
                                  title="Delete Event"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: EVENT-BASED MEDIA CREW */}
                  {editorTab === "crew" && (
                    <div className="space-y-5">
                      {crewSections.map((ev) => {
                        const evtPhotos = (selectedBudget.photographers || []).filter((p) =>
                          ev.id === "general" ? !p.eventId : p.eventId === ev.id
                        );
                        const evtVideos = (selectedBudget.videographers || []).filter((v) =>
                          ev.id === "general" ? !v.eventId : v.eventId === ev.id
                        );

                        return (
                          <div
                            key={ev.id}
                            className="bg-zinc-900/25 border border-zinc-800 rounded-2xl p-4 space-y-4"
                          >
                            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                              <h4
                                style={{ fontFamily: "'Cormorant Garamond', serif" }}
                                className="text-lg font-semibold text-[#d4af37]"
                              >
                                {ev.id === "general"
                                  ? "General Coverage Crew"
                                  : `${ev.name || "Event"} Coverage Crew`}
                              </h4>
                              {ev.date && (
                                <span className="text-[10px] text-zinc-500 font-mono">
                                  {formatEventDate(ev.date)}
                                </span>
                              )}
                            </div>

                            {/* Photographers for this event */}
                            <div className="space-y-2.5">
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                  <Camera size={13} className="text-[#b4975a]" /> Photographers
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    addCrewForEvent("photographers", ev.id, ev.name || "Event")
                                  }
                                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold py-1 px-2.5 rounded-lg text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={11} /> Add Photographer
                                </button>
                              </div>

                              {evtPhotos.map((p, idx) => (
                                <div
                                  key={p.id}
                                  className="space-y-2 bg-zinc-950/70 p-2.5 rounded-xl border border-zinc-800/80"
                                >
                                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                                    <input
                                      type="text"
                                      value={p.name}
                                      onChange={(e) =>
                                        updateListItemById("photographers", p.id, "name", e.target.value)
                                      }
                                      placeholder="Photographer Name"
                                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-[#b4975a] focus:outline-none flex-1"
                                    />
                                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                                      <div className="relative flex-1 sm:w-28">
                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs">
                                          ₹
                                        </span>
                                        <input
                                          id={`editor-photo-rate-${p.id}`}
                                          type="number"
                                          value={p.charge}
                                          onChange={(e) =>
                                            updateListItemById(
                                              "photographers",
                                              p.id,
                                              "charge",
                                              parseFloat(e.target.value) || 0
                                            )
                                          }
                                          className="bg-zinc-900 border border-zinc-800 rounded-xl pl-6 pr-2.5 py-1.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full text-right"
                                        />
                                      </div>
                                      <label className="flex items-center gap-1.5 cursor-pointer select-none px-1.5">
                                        <input
                                          type="checkbox"
                                          checked={!!p.isMe}
                                          onChange={(e) =>
                                            updateListItemById("photographers", p.id, "isMe", e.target.checked)
                                          }
                                          className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                                        />
                                        <span className="text-[10px] text-amber-300 font-bold uppercase">
                                          Me
                                        </span>
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          moveCrewWithinEvent("photographers", p.id, ev.id, -1)
                                        }
                                        disabled={idx === 0}
                                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-30 cursor-pointer"
                                        title="Move Up"
                                      >
                                        <ArrowUp size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          moveCrewWithinEvent("photographers", p.id, ev.id, 1)
                                        }
                                        disabled={idx === evtPhotos.length - 1}
                                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-30 cursor-pointer"
                                        title="Move Down"
                                      >
                                        <ArrowDown size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeListItemById("photographers", p.id)}
                                        className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 p-1.5 rounded-lg cursor-pointer"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {getCrewRatePresets(ev.name).map((opt) => (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() =>
                                          updateListItemById("photographers", p.id, "charge", opt.value)
                                        }
                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                          Number(p.charge) === opt.value
                                            ? "bg-[#b4975a] text-zinc-950 border-[#b4975a]"
                                            : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600"
                                        }`}
                                      >
                                        {opt.label}: ₹{opt.value.toLocaleString("en-IN")}
                                      </button>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const el = document.getElementById(`editor-photo-rate-${p.id}`);
                                        if (el) {
                                          el.focus();
                                          el.select();
                                        }
                                      }}
                                      className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white cursor-pointer"
                                    >
                                      Type Custom
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Videographers for this event */}
                            <div className="space-y-2.5 pt-2 border-t border-zinc-800/60">
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                                  <Video size={13} className="text-[#b4975a]" /> Videographers
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    addCrewForEvent("videographers", ev.id, ev.name || "Event")
                                  }
                                  className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold py-1 px-2.5 rounded-lg text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={11} /> Add Videographer
                                </button>
                              </div>

                              {evtVideos.map((v, idx) => (
                                <div
                                  key={v.id}
                                  className="space-y-2 bg-zinc-950/70 p-2.5 rounded-xl border border-zinc-800/80"
                                >
                                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                                    <input
                                      type="text"
                                      value={v.name}
                                      onChange={(e) =>
                                        updateListItemById("videographers", v.id, "name", e.target.value)
                                      }
                                      placeholder="Videographer Name"
                                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white text-xs focus:border-[#b4975a] focus:outline-none flex-1"
                                    />
                                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                                      <div className="relative flex-1 sm:w-28">
                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs">
                                          ₹
                                        </span>
                                        <input
                                          id={`editor-video-rate-${v.id}`}
                                          type="number"
                                          value={v.charge}
                                          onChange={(e) =>
                                            updateListItemById(
                                              "videographers",
                                              v.id,
                                              "charge",
                                              parseFloat(e.target.value) || 0
                                            )
                                          }
                                          className="bg-zinc-900 border border-zinc-800 rounded-xl pl-6 pr-2.5 py-1.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full text-right"
                                        />
                                      </div>
                                      <label className="flex items-center gap-1.5 cursor-pointer select-none px-1.5">
                                        <input
                                          type="checkbox"
                                          checked={!!v.isMe}
                                          onChange={(e) =>
                                            updateListItemById("videographers", v.id, "isMe", e.target.checked)
                                          }
                                          className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                                        />
                                        <span className="text-[10px] text-amber-300 font-bold uppercase">
                                          Me
                                        </span>
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          moveCrewWithinEvent("videographers", v.id, ev.id, -1)
                                        }
                                        disabled={idx === 0}
                                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-30 cursor-pointer"
                                        title="Move Up"
                                      >
                                        <ArrowUp size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          moveCrewWithinEvent("videographers", v.id, ev.id, 1)
                                        }
                                        disabled={idx === evtVideos.length - 1}
                                        className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 disabled:opacity-30 cursor-pointer"
                                        title="Move Down"
                                      >
                                        <ArrowDown size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeListItemById("videographers", v.id)}
                                        className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 p-1.5 rounded-lg cursor-pointer"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {getCrewRatePresets(ev.name).map((opt) => (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() =>
                                          updateListItemById("videographers", v.id, "charge", opt.value)
                                        }
                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                          Number(v.charge) === opt.value
                                            ? "bg-[#b4975a] text-zinc-950 border-[#b4975a]"
                                            : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600"
                                        }`}
                                      >
                                        {opt.label}: ₹{opt.value.toLocaleString("en-IN")}
                                      </button>
                                    ))}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const el = document.getElementById(`editor-video-rate-${v.id}`);
                                        if (el) {
                                          el.focus();
                                          el.select();
                                        }
                                      }}
                                      className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white cursor-pointer"
                                    >
                                      Type Custom
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}

                      <div className="space-y-1.5 border-t border-zinc-800 pt-4">
                        <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                          Drone / Aerial Coverage Charge (₹)
                        </label>
                        <input
                          type="number"
                          value={selectedBudget.droneCharge || 0}
                          onChange={(e) =>
                            updateField("droneCharge", parseFloat(e.target.value) || 0)
                          }
                          className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                        />
                      </div>
                    </div>
                  )}

                  {/* TAB: SAVE THE DATE */}
                  {editorTab === "std" && (
                    <div className="space-y-5">
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <Heart size={13} className="text-[#b4975a]" /> Save the Date Pre-Shoot Expenses
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-zinc-900/20 border border-zinc-800 p-4 rounded-2xl">
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Photographer Charge (₹)
                          </label>
                          <input
                            type="number"
                            value={selectedBudget.stdPhotoCharge || 0}
                            onChange={(e) =>
                              updateField("stdPhotoCharge", parseFloat(e.target.value) || 0)
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                          <label className="flex items-center gap-1.5 mt-1 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={!!selectedBudget.stdPhotoIsMe}
                              onChange={(e) => updateField("stdPhotoIsMe", e.target.checked)}
                              className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                            />
                            <span className="text-[10px] text-[#b4975a] font-bold">
                              I am the photographer
                            </span>
                          </label>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Videographer Charge (₹)
                          </label>
                          <input
                            type="number"
                            value={selectedBudget.stdVideoCharge || 0}
                            onChange={(e) =>
                              updateField("stdVideoCharge", parseFloat(e.target.value) || 0)
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                          <label className="flex items-center gap-1.5 mt-1 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={!!selectedBudget.stdVideoIsMe}
                              onChange={(e) => updateField("stdVideoIsMe", e.target.checked)}
                              className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                            />
                            <span className="text-[10px] text-[#b4975a] font-bold">
                              I am the videographer
                            </span>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Per Photo Print Charge (₹)
                          </label>
                          <input
                            type="number"
                            value={selectedBudget.stdPerPhotoCharge || 0}
                            onChange={(e) =>
                              updateField("stdPerPhotoCharge", parseFloat(e.target.value) || 0)
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Number of Photos
                          </label>
                          <input
                            type="number"
                            value={selectedBudget.stdPhotoQty || 0}
                            onChange={(e) =>
                              updateField("stdPhotoQty", parseInt(e.target.value, 10) || 0)
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Video Editing Fee (₹)
                          </label>
                          <input
                            type="number"
                            value={selectedBudget.stdEditingCharge || 0}
                            onChange={(e) =>
                              updateField("stdEditingCharge", parseFloat(e.target.value) || 0)
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: ALBUMS & FRAMES */}
                  {editorTab === "albums" && (
                    <div className="space-y-6">
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                          <BookOpen size={13} className="text-[#b4975a]" /> Album Specifications
                        </h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">
                              Album Qty
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.albumQty ?? 0}
                              onChange={(e) =>
                                updateField("albumQty", parseInt(e.target.value, 10) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">
                              Cover Cost (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.albumCoverCharge || 0}
                              onChange={(e) =>
                                updateField("albumCoverCharge", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">
                              Leafs/Sheets
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.albumLeafs || 0}
                              onChange={(e) =>
                                updateField("albumLeafs", parseInt(e.target.value, 10) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">
                              Leaf Rate (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.albumLeafCharge || 0}
                              onChange={(e) =>
                                updateField("albumLeafCharge", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-1 space-y-1.5">
                            <label className="text-[9px] text-zinc-400 font-bold uppercase tracking-wider">
                              Design/Leaf (₹)
                            </label>
                            <input
                              type="number"
                              value={selectedBudget.albumDesigningCharge || 0}
                              onChange={(e) =>
                                updateField("albumDesigningCharge", parseFloat(e.target.value) || 0)
                              }
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-zinc-800 pt-5">
                        <div className="flex justify-between items-center gap-2">
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                            <FileText size={13} className="text-[#b4975a]" /> Photo Frames
                          </h4>
                          <button
                            type="button"
                            onClick={() => addSimpleItem("frames")}
                            className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold py-1.5 px-3 rounded-lg text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                          >
                            <Plus size={11} /> Add Frame
                          </button>
                        </div>

                        <div className="space-y-2.5">
                          {(selectedBudget.frames || []).map((f) => (
                            <div
                              key={f.id}
                              className="flex flex-col sm:flex-row gap-2 sm:items-center bg-zinc-900/30 p-2.5 rounded-xl border border-zinc-800/80"
                            >
                              <input
                                type="text"
                                value={f.size}
                                onChange={(e) =>
                                  updateListItemById("frames", f.id, "size", e.target.value)
                                }
                                placeholder="Size e.g. 12x18"
                                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none flex-1"
                              />
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  value={f.qty}
                                  min="1"
                                  onChange={(e) =>
                                    updateListItemById(
                                      "frames",
                                      f.id,
                                      "qty",
                                      parseInt(e.target.value, 10) || 1
                                    )
                                  }
                                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-2 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-16 text-center"
                                />
                                <div className="relative flex-1 sm:w-28">
                                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs">
                                    ₹
                                  </span>
                                  <input
                                    type="number"
                                    value={f.charge}
                                    onChange={(e) =>
                                      updateListItemById(
                                        "frames",
                                        f.id,
                                        "charge",
                                        parseFloat(e.target.value) || 0
                                      )
                                    }
                                    className="bg-zinc-900 border border-zinc-800 rounded-xl pl-6 pr-2.5 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full text-right"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeListItemById("frames", f.id)}
                                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 p-2 rounded-lg cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: MEDIA OUTPUTS & CUSTOM */}
                  {editorTab === "outputs" && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Video Editing Charge (₹)
                          </label>
                          <input
                            type="number"
                            value={selectedBudget.videoEditingCharge || 0}
                            onChange={(e) =>
                              updateField("videoEditingCharge", parseFloat(e.target.value) || 0)
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
                            Pendrive / Storage Cost (₹)
                          </label>
                          <input
                            type="number"
                            value={selectedBudget.pendriveCharge || 0}
                            onChange={(e) =>
                              updateField("pendriveCharge", parseFloat(e.target.value) || 0)
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                          />
                        </div>
                      </div>

                      <div className="space-y-3 border-t border-zinc-800 pt-5">
                        <div className="flex justify-between items-center gap-2">
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                            <Sliders size={13} className="text-[#b4975a]" /> Other Custom Expenses
                          </h4>
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...(selectedBudget.customExpenses || [])];
                                updated.push({
                                  id: generateId(),
                                  name: "1 Reel",
                                  charge: Number(officeSettings?.reelCharge ?? DEFAULT_STUDIO_RATES.reelCharge)
                                });
                                setSelectedBudget({ ...selectedBudget, customExpenses: updated });
                              }}
                              className="bg-[#b4975a]/15 hover:bg-[#b4975a]/25 border border-[#b4975a]/40 text-[#d4af37] font-bold py-1.5 px-3 rounded-lg text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                            >
                              <Plus size={11} /> 1 Reel (₹{officeSettings?.reelCharge ?? 500})
                            </button>
                            <button
                              type="button"
                              onClick={() => addSimpleItem("customExpenses")}
                              className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold py-1.5 px-3 rounded-lg text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                            >
                              <Plus size={11} /> Add Expense
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          {(selectedBudget.customExpenses || []).map((c) => (
                            <div
                              key={c.id}
                              className="flex flex-col sm:flex-row gap-2 sm:items-center bg-zinc-900/30 p-2.5 rounded-xl border border-zinc-800/80"
                            >
                              <input
                                type="text"
                                value={c.name}
                                onChange={(e) =>
                                  updateListItemById("customExpenses", c.id, "name", e.target.value)
                                }
                                placeholder="Expense description"
                                className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none flex-1"
                              />
                              <div className="flex items-center gap-2">
                                <div className="relative flex-1 sm:w-32">
                                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs">
                                    ₹
                                  </span>
                                  <input
                                    type="number"
                                    value={c.charge}
                                    onChange={(e) =>
                                      updateListItemById(
                                        "customExpenses",
                                        c.id,
                                        "charge",
                                        parseFloat(e.target.value) || 0
                                      )
                                    }
                                    className="bg-zinc-900 border border-zinc-800 rounded-xl pl-6 pr-2.5 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full text-right"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeListItemById("customExpenses", c.id)}
                                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 p-2 rounded-lg cursor-pointer"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-4 border-t border-zinc-800">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("Delete this wedding budget permanently?")) {
                          const id = selectedBudget.id;
                          setSelectedBudget(null);
                          deleteOfficeBudgetAPI(id);
                        }
                      }}
                      className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Trash2 size={14} /> Delete Budget
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveActive()}
                      className="bg-green-600 hover:bg-green-500 text-white font-bold py-2.5 px-5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Save size={14} /> Save Changes
                    </button>
                  </div>
                </div>

                {/* RIGHT COLUMN: LIVE FINANCIAL SUMMARY */}
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl sm:rounded-3xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-20">
                  <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
                    <div>
                      <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">
                        Live Financial Summary
                      </span>
                      <h4
                        style={{ fontFamily: "'Cormorant Garamond', serif" }}
                        className="text-xl text-white font-light"
                      >
                        Profit &amp; Pricing
                      </h4>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-1 rounded-full border font-bold uppercase tracking-wider ${marginBadgeClass}`}
                    >
                      {marginBadgeText}
                    </span>
                  </div>

                  {/* Circular Profit Gauge */}
                  <div className="flex justify-center py-1">
                    <div className="relative w-36 h-36 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 150 150">
                        <circle
                          cx="75"
                          cy="75"
                          r="64"
                          fill="none"
                          stroke="rgba(255,255,255,0.08)"
                          strokeWidth="10"
                        />
                        <circle
                          cx="75"
                          cy="75"
                          r="64"
                          fill="none"
                          stroke={
                            fin.marginPercent >= 35
                              ? "#10b981"
                              : fin.marginPercent >= 15
                              ? "#d4af37"
                              : "#ef4444"
                          }
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                        />
                      </svg>
                      <div className="absolute text-center">
                        <span className="text-2xl font-bold text-white block leading-none">
                          {fin.marginPercent}%
                        </span>
                        <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-bold mt-1 block">
                          Profit Margin
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Core Numbers */}
                  <div className="space-y-2.5 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Package Revenue</span>
                      <span className="text-white font-bold">{formatINR(fin.packagePrice)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Total Expenses</span>
                      <span className="text-red-400 font-bold">{formatINR(fin.totalExpense)}</span>
                    </div>
                    <div className="flex justify-between items-center border-t border-zinc-900 pt-2 font-bold">
                      <span className="text-zinc-300">Net Profit</span>
                      <span className={fin.netProfit >= 0 ? "text-green-400" : "text-red-400"}>
                        {formatINR(fin.netProfit)}
                      </span>
                    </div>

                    <div
                      className={`${
                        fin.myTotalEarnings >= 0
                          ? "bg-[#b4975a]/10 border-[#b4975a]/25"
                          : "bg-red-500/10 border-red-500/25"
                      } border p-3.5 rounded-2xl space-y-1`}
                    >
                      <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Coins size={12} className="text-[#b4975a]" />
                        {fin.myTotalEarnings >= 0 ? "Total I Make" : "Net Deficit"}
                      </span>
                      <div
                        style={{ fontFamily: "'Cormorant Garamond', serif" }}
                        className="text-2xl font-bold text-[#d4af37]"
                      >
                        {formatINR(fin.myTotalEarnings)}
                      </div>
                      <p className="text-[10px] text-zinc-500">
                        Net profit + ₹{fin.myPersonalFees.toLocaleString("en-IN")} own crew fees
                      </p>
                    </div>
                  </div>

                  {/* Margin Pricing Helper */}
                  <div className="border-t border-zinc-900 pt-4 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#d4af37]">
                      <Sparkles size={13} />
                      <span>Margin Pricing Helper</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { pct: 20, label: "20% Low" },
                        { pct: 35, label: "35% Rec." },
                        { pct: 50, label: "50% High" }
                      ].map((opt) => (
                        <button
                          key={opt.pct}
                          type="button"
                          onClick={() => setTargetMarginPct(opt.pct)}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                            targetMarginPct === opt.pct
                              ? "bg-[#b4975a] text-zinc-950 border-[#b4975a]"
                              : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-between items-center text-xs bg-zinc-900/60 px-3 py-2 rounded-xl border border-zinc-800">
                      <span className="text-zinc-400">Suggested Price:</span>
                      <span className="text-[#d4af37] font-bold font-mono">
                        {formatINR(suggestedPrice)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateField("budgetMode", "standard");
                        updateField("packagePrice", suggestedPrice);
                      }}
                      className="w-full py-2 bg-[#b4975a]/20 hover:bg-[#b4975a]/30 text-[#d4af37] border border-[#b4975a]/40 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      Apply Suggested Price
                    </button>
                  </div>

                  {/* Expense Breakdown */}
                  <div className="border-t border-zinc-900 pt-4 space-y-2 text-[11px]">
                    <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                      Expense Breakdown
                    </h4>
                    {[
                      { label: "Travel & Logistics", val: fin.logisticsExpense },
                      { label: "Photo & Video Crew", val: fin.crewExpense },
                      { label: "Save the Date", val: fin.stdExpense },
                      { label: "Albums & Design", val: fin.albumExpense },
                      { label: "Photo Frames", val: fin.framesExpense },
                      { label: "Media & Editing", val: fin.mediaExpense },
                      { label: "Custom Expenses", val: fin.customExpense }
                    ].map((row) => (
                      <div key={row.label} className="flex justify-between items-center">
                        <span className="text-zinc-500">{row.label}</span>
                        <span className="text-zinc-300 font-mono">{formatINR(row.val)}</span>
                      </div>
                    ))}
                  </div>

                  {/* Card Inclusions */}
                  <div className="border-t border-zinc-900 pt-4 space-y-2">
                    <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                      Card Inclusions
                    </h4>
                    {[
                      { key: "includeHdHighlight", label: "Include Highlights Video" },
                      { key: "includeFullHd", label: "Include Full HD Video" },
                      { key: "includeReel", label: "Include Wedding Reel" },
                      { key: "include2Frames", label: "Include 2 Wall Frames" }
                    ].map((inc) => (
                      <label key={inc.key} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBudget[inc.key] !== false}
                          onChange={(e) => updateField(inc.key, e.target.checked)}
                          className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                        />
                        <span className="text-zinc-300">{inc.label}</span>
                      </label>
                    ))}
                  </div>

                  {/* Copy & Proposal Actions */}
                  <div className="space-y-2 pt-2 border-t border-zinc-900">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(formatBudgetSummaryText(selectedBudget, fin));
                        setCopiedSummary(true);
                        setTimeout(() => setCopiedSummary(false), 2000);
                      }}
                      className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copiedSummary ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                      {copiedSummary ? "Copied Summary!" : "Copy Budget Summary"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(formatCustomerPackageText(selectedBudget, fin));
                        setCopiedPackage(true);
                        setTimeout(() => setCopiedPackage(false), 2000);
                      }}
                      className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copiedPackage ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                      {copiedPackage ? "Copied Quote!" : "Copy Package Text"}
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenProposalAndSave}
                      className="w-full py-3 bg-gradient-to-r from-[#d4af37] to-[#b4975a] hover:brightness-110 text-zinc-950 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#b4975a]/15"
                    >
                      <Layout size={14} /> Designing DreamWed Stories Proposal Page
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      )}

      {/* 4-STEP WIZARD MODAL (Track Wedding Budget / Create Custom Package) */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl sm:rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
                className="text-2xl text-white font-light"
              >
                {wizard.mode === "track" ? "Track Wedding Budget" : "Create Custom Package"}
              </h3>
              <button
                onClick={() => setWizardOpen(false)}
                className="p-1.5 rounded-full bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Stepper Indicator */}
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { num: 1, label: "Basics" },
                { num: 2, label: "Crew" },
                { num: 3, label: "Albums" },
                { num: 4, label: "Final" }
              ].map((s) => (
                <div
                  key={s.num}
                  className={`py-2 px-1 rounded-xl border text-[11px] font-bold transition-all ${
                    wizard.step === s.num
                      ? "border-[#b4975a] bg-[#b4975a]/15 text-[#d4af37]"
                      : wizard.step > s.num
                      ? "border-green-500/30 bg-green-500/10 text-green-400"
                      : "border-zinc-800 bg-zinc-900/40 text-zinc-500"
                  }`}
                >
                  {s.num}. {s.label}
                </div>
              ))}
            </div>

            <form onSubmit={handleWizardSubmit} className="space-y-4">
              {/* STEP 1: BASICS + SAVE THE DATE */}
              {wizard.step === 1 && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">
                      Wedding Couple / Client Name *
                    </label>
                    <input
                      type="text"
                      value={wizard.clientName}
                      onChange={(e) => setWizard({ ...wizard, clientName: e.target.value })}
                      placeholder="e.g. Rohin & Meenu"
                      required
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">
                      Event Location (Venue) *
                    </label>
                    <input
                      type="text"
                      value={wizard.location}
                      onChange={(e) => setWizard({ ...wizard, location: e.target.value })}
                      placeholder="e.g. Trivandrum"
                      required
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                    />
                  </div>

                  {wizard.mode === "track" && (
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-300 font-bold">
                        Total Package Price (Revenue) *
                      </label>
                      <input
                        type="number"
                        value={wizard.packagePrice}
                        onChange={(e) => setWizard({ ...wizard, packagePrice: e.target.value })}
                        placeholder="Enter package price ₹"
                        min="0"
                        required
                        className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-300 font-bold">Travel Charge (₹)</label>
                      <input
                        type="number"
                        value={wizard.travelCharge}
                        onChange={(e) => setWizard({ ...wizard, travelCharge: e.target.value })}
                        placeholder="e.g. 2000"
                        min="0"
                        className="bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                      />
                      <label className="flex items-center gap-1.5 mt-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={wizard.travelPaidByCustomer}
                          onChange={(e) =>
                            setWizard({ ...wizard, travelPaidByCustomer: e.target.checked })
                          }
                          className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                        />
                        <span className="text-[10px] text-zinc-400">Paid by Customer</span>
                      </label>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-300 font-bold">Stay Expense (₹)</label>
                      <input
                        type="number"
                        value={wizard.stayExpense}
                        onChange={(e) => setWizard({ ...wizard, stayExpense: e.target.value })}
                        min="0"
                        className="bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] text-zinc-300 font-bold">Food Expense (₹)</label>
                      <input
                        type="number"
                        value={wizard.foodExpense}
                        onChange={(e) => setWizard({ ...wizard, foodExpense: e.target.value })}
                        min="0"
                        className="bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-white text-xs focus:border-[#b4975a] focus:outline-none w-full"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-zinc-800 pt-3">
                    <div className="flex items-center justify-between gap-3">
                      <label className="text-[11px] text-zinc-300 font-bold">
                        How many events?
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="12"
                        value={wizard.eventsList.length}
                        onChange={(e) => setWizardEventCount(e.target.value)}
                        className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white text-xs w-24 text-center"
                      />
                    </div>
                    {wizard.eventsList.map((ev, idx) => (
                      <div key={ev.id} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={ev.name}
                          onChange={(e) => {
                            const updated = [...wizard.eventsList];
                            updated[idx] = { ...updated[idx], name: e.target.value };
                            setWizard({ ...wizard, eventsList: updated });
                          }}
                          placeholder={`Event #${idx + 1} Name (e.g. Haldi)`}
                          className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs"
                        />
                        <input
                          type="date"
                          value={ev.date}
                          onChange={(e) => {
                            const updated = [...wizard.eventsList];
                            updated[idx] = { ...updated[idx], date: e.target.value };
                            setWizard({ ...wizard, eventsList: updated });
                          }}
                          className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Save the Date section inside Step 1 */}
                  <div className="border-t border-zinc-800 pt-3 space-y-3">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={wizard.includeStd}
                        onChange={(e) => setWizard({ ...wizard, includeStd: e.target.checked })}
                        className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-4 h-4"
                      />
                      <span className="text-xs font-bold text-[#d4af37]">
                        Include Save the Date Pre-Shoot
                      </span>
                    </label>

                    {wizard.includeStd && (
                      <div className="bg-[#b4975a]/5 border border-[#b4975a]/25 rounded-2xl p-3.5 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase">
                              Save the Date Photographer (₹)
                            </label>
                            <input
                              type="number"
                              value={wizard.stdPhotoCharge}
                              onChange={(e) =>
                                setWizard({ ...wizard, stdPhotoCharge: e.target.value })
                              }
                              min="0"
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                            />
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={wizard.stdPhotoIsMe}
                                onChange={(e) =>
                                  setWizard({ ...wizard, stdPhotoIsMe: e.target.checked })
                                }
                                className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                              />
                              <span className="text-[10px] text-[#d4af37]">I am the photographer</span>
                            </label>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase">
                              Save the Date Videographer (₹)
                            </label>
                            <input
                              type="number"
                              value={wizard.stdVideoCharge}
                              onChange={(e) =>
                                setWizard({ ...wizard, stdVideoCharge: e.target.value })
                              }
                              min="0"
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                            />
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={wizard.stdVideoIsMe}
                                onChange={(e) =>
                                  setWizard({ ...wizard, stdVideoIsMe: e.target.checked })
                                }
                                className="rounded border-zinc-700 text-[#b4975a] bg-zinc-900 w-3.5 h-3.5"
                              />
                              <span className="text-[10px] text-[#d4af37]">I am the videographer</span>
                            </label>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase">
                              Per Photo Charge (₹)
                            </label>
                            <input
                              type="number"
                              value={wizard.stdPerPhotoCharge}
                              onChange={(e) =>
                                setWizard({ ...wizard, stdPerPhotoCharge: e.target.value })
                              }
                              min="0"
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase">
                              Number of Photos
                            </label>
                            <input
                              type="number"
                              value={wizard.stdPhotoQty}
                              onChange={(e) =>
                                setWizard({ ...wizard, stdPhotoQty: e.target.value })
                              }
                              min="0"
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-zinc-400 font-bold uppercase">
                              Video Editing Fee (₹)
                            </label>
                            <input
                              type="number"
                              value={wizard.stdEditingCharge}
                              onChange={(e) =>
                                setWizard({ ...wizard, stdEditingCharge: e.target.value })
                              }
                              min="0"
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 2: CREW */}
              {wizard.step === 2 && (
                <div className="space-y-4">
                  {(wizard.eventsList.filter((e) => e.name.trim()).length > 0
                    ? wizard.eventsList.filter((e) => e.name.trim())
                    : [{ id: "general", name: "General Coverage" }]
                  ).map((ev) => {
                    const evtPhotos = wizard.photographers.filter((p) => p.eventId === ev.id);
                    const evtVideos = wizard.videographers.filter((v) => v.eventId === ev.id);
                    return (
                      <div
                        key={ev.id}
                        className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-3.5 space-y-3"
                      >
                        <h4 className="text-sm font-bold text-[#d4af37]">{ev.name} Crew</h4>

                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-[11px] font-bold text-zinc-300">Photographers</span>
                            <button
                              type="button"
                              onClick={() =>
                                setWizard((prev) => ({
                                  ...prev,
                                  photographers: [
                                    ...prev.photographers,
                                    {
                                      id: generateId(),
                                      eventId: ev.id,
                                      name: `Photographer #${evtPhotos.length + 1} (${ev.name})`,
                                      charge: getDefaultCrewRate(ev.name, "photo", officeSettings),
                                      isMe: false
                                    }
                                  ]
                                }))
                              }
                              className="text-[10px] bg-zinc-800 hover:bg-zinc-700 text-white px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                            >
                              + Add Photographer
                            </button>
                          </div>
                          {evtPhotos.map((p) => (
                            <div key={p.id} className="space-y-1.5 bg-zinc-950/60 p-2 rounded-xl border border-zinc-800/80">
                              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                <input
                                  type="text"
                                  value={p.name}
                                  onChange={(e) =>
                                    setWizard((prev) => ({
                                      ...prev,
                                      photographers: prev.photographers.map((x) =>
                                        x.id === p.id ? { ...x, name: e.target.value } : x
                                      )
                                    }))
                                  }
                                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white text-xs flex-1 min-w-[140px]"
                                />
                                <input
                                  id={`wizard-photo-rate-${p.id}`}
                                  type="number"
                                  value={p.charge}
                                  onChange={(e) =>
                                    setWizard((prev) => ({
                                      ...prev,
                                      photographers: prev.photographers.map((x) =>
                                        x.id === p.id ? { ...x, charge: e.target.value } : x
                                      )
                                    }))
                                  }
                                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white text-xs w-28 text-right"
                                />
                                <label className="flex items-center gap-1 text-[10px] text-amber-300 font-bold">
                                  <input
                                    type="checkbox"
                                    checked={p.isMe}
                                    onChange={(e) =>
                                      setWizard((prev) => ({
                                        ...prev,
                                        photographers: prev.photographers.map((x) =>
                                          x.id === p.id ? { ...x, isMe: e.target.checked } : x
                                        )
                                      }))
                                    }
                                  />
                                  Me
                                </label>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {getCrewRatePresets(ev.name).map((opt) => (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() =>
                                      setWizard((prev) => ({
                                        ...prev,
                                        photographers: prev.photographers.map((x) =>
                                          x.id === p.id ? { ...x, charge: opt.value } : x
                                        )
                                      }))
                                    }
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                      Number(p.charge) === opt.value
                                        ? "bg-[#b4975a] text-zinc-950 border-[#b4975a]"
                                        : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600"
                                    }`}
                                  >
                                    {opt.label}: ₹{opt.value.toLocaleString("en-IN")}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const el = document.getElementById(`wizard-photo-rate-${p.id}`);
                                    if (el) {
                                      el.focus();
                                      el.select();
                                    }
                                  }}
                                  className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white cursor-pointer"
                                >
                                  Type Custom
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2 pt-2 border-t border-zinc-800">
                          <div className="flex justify-between items-center">
                            <span className="text-[11px] font-bold text-zinc-300">Videographers</span>
                            <button
                              type="button"
                              onClick={() =>
                                setWizard((prev) => ({
                                  ...prev,
                                  videographers: [
                                    ...prev.videographers,
                                    {
                                      id: generateId(),
                                      eventId: ev.id,
                                      name: `Videographer #${evtVideos.length + 1} (${ev.name})`,
                                      charge: getDefaultCrewRate(ev.name, "video", officeSettings),
                                      isMe: false
                                    }
                                  ]
                                }))
                              }
                              className="text-[10px] bg-zinc-800 hover:bg-zinc-700 text-white px-2.5 py-1 rounded-lg font-bold cursor-pointer"
                            >
                              + Add Videographer
                            </button>
                          </div>
                          {evtVideos.map((v) => (
                            <div key={v.id} className="space-y-1.5 bg-zinc-950/60 p-2 rounded-xl border border-zinc-800/80">
                              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                <input
                                  type="text"
                                  value={v.name}
                                  onChange={(e) =>
                                    setWizard((prev) => ({
                                      ...prev,
                                      videographers: prev.videographers.map((x) =>
                                        x.id === v.id ? { ...x, name: e.target.value } : x
                                      )
                                    }))
                                  }
                                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white text-xs flex-1 min-w-[140px]"
                                />
                                <input
                                  id={`wizard-video-rate-${v.id}`}
                                  type="number"
                                  value={v.charge}
                                  onChange={(e) =>
                                    setWizard((prev) => ({
                                      ...prev,
                                      videographers: prev.videographers.map((x) =>
                                        x.id === v.id ? { ...x, charge: e.target.value } : x
                                      )
                                    }))
                                  }
                                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-white text-xs w-28 text-right"
                                />
                                <label className="flex items-center gap-1 text-[10px] text-amber-300 font-bold">
                                  <input
                                    type="checkbox"
                                    checked={v.isMe}
                                    onChange={(e) =>
                                      setWizard((prev) => ({
                                        ...prev,
                                        videographers: prev.videographers.map((x) =>
                                          x.id === v.id ? { ...x, isMe: e.target.checked } : x
                                        )
                                      }))
                                    }
                                  />
                                  Me
                                </label>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {getCrewRatePresets(ev.name).map((opt) => (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() =>
                                      setWizard((prev) => ({
                                        ...prev,
                                        videographers: prev.videographers.map((x) =>
                                          x.id === v.id ? { ...x, charge: opt.value } : x
                                        )
                                      }))
                                    }
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                                      Number(v.charge) === opt.value
                                        ? "bg-[#b4975a] text-zinc-950 border-[#b4975a]"
                                        : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600"
                                    }`}
                                  >
                                    {opt.label}: ₹{opt.value.toLocaleString("en-IN")}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const el = document.getElementById(`wizard-video-rate-${v.id}`);
                                    if (el) {
                                      el.focus();
                                      el.select();
                                    }
                                  }}
                                  className="px-2 py-1 rounded-lg text-[10px] font-bold border bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white cursor-pointer"
                                >
                                  Type Custom
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">
                      Drone Charge (Expense ₹)
                    </label>
                    <input
                      type="number"
                      value={wizard.droneCharge}
                      onChange={(e) => setWizard({ ...wizard, droneCharge: e.target.value })}
                      min="0"
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                    />
                  </div>
                </div>
              )}

              {/* STEP 3: ALBUMS */}
              {wizard.step === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">How many Albums?</label>
                    <input
                      type="number"
                      min="0"
                      value={wizard.albumQty}
                      onChange={(e) => setWizard({ ...wizard, albumQty: e.target.value })}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">
                      Cover Charge (Per Album ₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={wizard.albumCoverCharge}
                      onChange={(e) => setWizard({ ...wizard, albumCoverCharge: e.target.value })}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">
                      Number of Leafs (Per Album)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={wizard.albumLeafs}
                      onChange={(e) => setWizard({ ...wizard, albumLeafs: e.target.value })}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">
                      Per Leaf Print Cost (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={wizard.albumLeafCharge}
                      onChange={(e) => setWizard({ ...wizard, albumLeafCharge: e.target.value })}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] text-zinc-300 font-bold">
                      Designing Charge (Per Leaf ₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={wizard.albumDesigningCharge}
                      onChange={(e) =>
                        setWizard({ ...wizard, albumDesigningCharge: e.target.value })
                      }
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                    />
                  </div>
                </div>
              )}

              {/* STEP 4: FINAL */}
              {wizard.step === 4 &&
                (() => {
                  const { totalExpense, suggestedPrice } = computeWizardExpenseAndSuggested(wizard);
                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[11px] text-zinc-300 font-bold">
                            Video Editing Charge (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={wizard.videoEditingCharge}
                            onChange={(e) =>
                              setWizard({ ...wizard, videoEditingCharge: e.target.value })
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-zinc-300 font-bold">
                            Pendrive Charge (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={wizard.pendriveCharge}
                            onChange={(e) =>
                              setWizard({ ...wizard, pendriveCharge: e.target.value })
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-zinc-300 font-bold">
                            12x18 Frames (Qty &amp; Rate ₹)
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              min="0"
                              value={wizard.frameQty}
                              onChange={(e) => setWizard({ ...wizard, frameQty: e.target.value })}
                              placeholder="Qty"
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                            />
                            <input
                              type="number"
                              min="0"
                              value={wizard.frameCharge}
                              onChange={(e) => setWizard({ ...wizard, frameCharge: e.target.value })}
                              placeholder="Rate ₹"
                              className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] text-zinc-300 font-bold">
                            1 Reel Charge (₹)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={wizard.reelCharge}
                            onChange={(e) => setWizard({ ...wizard, reelCharge: e.target.value })}
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-white text-xs w-full"
                          />
                        </div>
                      </div>

                      <div className="bg-[#b4975a]/10 border border-[#b4975a]/30 rounded-2xl p-4 text-xs text-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span>
                          Total Expenses: <strong>{formatINR(totalExpense)}</strong>
                        </span>
                        <span className="text-[#d4af37]">
                          Suggested Price (35% margin): <strong>{formatINR(suggestedPrice)}</strong>
                        </span>
                      </div>

                      {wizard.mode === "create" && (
                        <div className="space-y-1">
                          <label className="text-[11px] text-zinc-300 font-bold">
                            Total Package Price (Revenue ₹) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            required
                            value={wizard.packagePrice}
                            onChange={(e) =>
                              setWizard({
                                ...wizard,
                                priceManuallyEdited: true,
                                packagePrice: e.target.value
                              })
                            }
                            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-xs w-full"
                          />
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* Wizard Footer Buttons */}
              <div className="flex justify-between items-center pt-4 border-t border-zinc-800 gap-3">
                <button
                  type="button"
                  disabled={wizard.step === 1}
                  onClick={() => setWizard((prev) => ({ ...prev, step: prev.step - 1 }))}
                  className="bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-bold py-2.5 px-4 rounded-xl text-xs border border-zinc-800 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft size={14} /> Back
                </button>

                {wizard.step < 4 ? (
                  <button
                    type="button"
                    onClick={handleWizardNext}
                    className="bg-[#b4975a] hover:bg-[#c5ab73] text-zinc-950 font-bold py-2.5 px-5 rounded-xl text-xs flex items-center gap-1 cursor-pointer"
                  >
                    Next <ChevronRight size={14} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={wizardSubmitting}
                    className="bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-bold py-2.5 px-5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check size={14} /> {wizardSubmitting ? "Saving..." : "Finish & Open Calculator"}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL (CONFIGURE DEFAULT RATES) */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl sm:rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3
                style={{ fontFamily: "'Cormorant Garamond', serif" }}
                className="text-2xl text-white font-light"
              >
                Default Studio <span className="italic text-[#b4975a]">Rates</span>
              </h3>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="p-1.5 rounded-full bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { key: "photoCharge", label: "Photographer Default (₹)" },
                { key: "videoCharge", label: "Videographer Default (₹)" },
                { key: "stdPhotoCharge", label: "Save the Date Photo (₹)" },
                { key: "stdVideoCharge", label: "Save the Date Video (₹)" },
                { key: "stdPerPhotoCharge", label: "STD Design / Photo (₹)" },
                { key: "videoEditingCharge", label: "Video Editing (₹)" },
                { key: "pendriveCharge", label: "Pendrive Cost (₹)" },
                { key: "frame12x18Charge", label: "12x18 Frame Rate (₹)" },
                { key: "reelCharge", label: "1 Reel Charge (₹)" },
                { key: "albumCoverCharge", label: "Album Cover Rate (₹)" },
                { key: "albumLeafCharge", label: "Per Leaf Print Cost (₹)" },
                { key: "albumDesigningCharge", label: "Design Per Leaf (₹)" }
              ].map((f) => (
                <div key={f.key} className="space-y-1">
                  <label className="text-[10px] text-zinc-400 font-bold uppercase">{f.label}</label>
                  <input
                    type="number"
                    min="0"
                    value={draftSettings?.[f.key] ?? 0}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        [f.key]: parseFloat(e.target.value) || 0
                      }))
                    }
                    className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs w-full"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-800">
              <button
                onClick={() => setShowSettingsModal(false)}
                className="bg-zinc-900 text-zinc-300 font-bold py-2 px-4 rounded-xl text-xs border border-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await saveOfficeSettingsAPI(draftSettings);
                  setShowSettingsModal(false);
                }}
                className="bg-[#b4975a] hover:bg-[#c5ab73] text-zinc-950 font-bold py-2 px-5 rounded-xl text-xs cursor-pointer"
              >
                Save Defaults
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE & DIRECT DOWNLOAD BUDGET PDF REPORT MODAL */}
      {reportBudget &&
        (() => {
          const fin = calculateBudgetFinancials(reportBudget);
          return (
            <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col items-center overflow-y-auto p-3 sm:p-6">
              <div className="w-full max-w-[794px] flex flex-wrap justify-between items-center gap-2 mb-4 no-print">
                <button
                  onClick={() => setReportBudget(null)}
                  className="bg-zinc-900 text-white px-4 py-2 rounded-xl text-xs font-bold border border-zinc-700 cursor-pointer"
                >
                  ✕ Close
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDownloadReportPdf}
                    disabled={generatingReportPdf}
                    className="bg-[#d4af37] hover:bg-[#c5a028] text-zinc-950 px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={14} />
                    {generatingReportPdf ? "Creating PDF..." : "Download PDF"}
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="bg-zinc-900 hover:bg-zinc-800 text-white px-4 py-2 rounded-xl text-xs font-bold border border-zinc-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer size={14} /> Print
                  </button>
                </div>
              </div>

              <div
                ref={reportContainerRef}
                className="w-full max-w-[794px] bg-white text-zinc-900 p-6 sm:p-10 rounded-xl shadow-2xl space-y-6"
              >
                <div className="flex justify-between items-start border-b border-zinc-200 pb-4">
                  <div>
                    <p className="text-[10px] tracking-[0.25em] uppercase text-[#9a7b38] font-bold">
                      DREAMWED STORIES &bull; STUDIO BUDGET REPORT
                    </p>
                    <h2
                      style={{ fontFamily: "'Cormorant Garamond', serif" }}
                      className="text-3xl font-semibold text-zinc-900 mt-1"
                    >
                      {reportBudget.clientName || "Wedding Client"}
                    </h2>
                    <p className="text-xs text-zinc-600 mt-0.5">
                      {reportBudget.location || "Venue TBD"} &bull;{" "}
                      {formatEventDate(reportBudget.date) || "Date TBD"}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-500 block">
                      Package Revenue
                    </span>
                    <strong className="text-2xl text-zinc-900">{formatINR(fin.packagePrice)}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-stone-50 p-4 rounded-xl border border-stone-200">
                  <div>
                    <span className="text-[10px] uppercase text-zinc-500 block">Revenue</span>
                    <strong className="text-base text-zinc-900">{formatINR(fin.packagePrice)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-zinc-500 block">Total Expenses</span>
                    <strong className="text-base text-red-600">{formatINR(fin.totalExpense)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-zinc-500 block">Net Profit</span>
                    <strong className="text-base text-emerald-700">
                      {formatINR(fin.netProfit)} ({fin.marginPercent}%)
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-zinc-500 block">My Total Earnings</span>
                    <strong className="text-base text-[#9a7b38]">{formatINR(fin.myTotalEarnings)}</strong>
                  </div>
                </div>

                {(reportBudget.eventsList || []).length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2">
                      Scheduled Events
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {reportBudget.eventsList.map((ev, i) => (
                        <div
                          key={ev.id || i}
                          className="border border-zinc-200 rounded-lg px-3 py-2 text-xs flex justify-between"
                        >
                          <span className="font-semibold">{ev.name || `Event #${i + 1}`}</span>
                          <span className="text-zinc-500">{formatEventDate(ev.date) || "TBD"}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-700 mb-2">
                    Itemized Expense Breakdown
                  </h4>
                  <table className="w-full text-xs border-collapse">
                    <tbody>
                      {[
                        ["Travel & Logistics", fin.logisticsExpense],
                        ["Media Crew & Drone", fin.crewExpense],
                        ["Save the Date Pre-Shoot", fin.stdExpense],
                        ["Albums & Designing", fin.albumExpense],
                        ["Wall Photo Frames", fin.framesExpense],
                        ["Video Editing & Pendrive", fin.mediaExpense],
                        ["Custom Expenses", fin.customExpense]
                      ].map(([label, val]) => (
                        <tr key={label} className="border-b border-zinc-100">
                          <td className="py-2 text-zinc-700">{label}</td>
                          <td className="py-2 text-right font-semibold text-zinc-900">
                            {formatINR(val)}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-zinc-300 font-bold">
                        <td className="py-2.5 text-zinc-900">Total Project Expense</td>
                        <td className="py-2.5 text-right text-red-600">{formatINR(fin.totalExpense)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {((reportBudget.photographers || []).length > 0 ||
                  (reportBudget.videographers || []).length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-200 text-xs">
                    <div>
                      <h5 className="font-bold text-zinc-700 mb-1">Photographers</h5>
                      <ul className="space-y-1 text-zinc-600">
                        {(reportBudget.photographers || []).map((p, i) => (
                          <li key={p.id || i} className="flex justify-between">
                            <span>
                              {p.name} {p.isMe ? "(Me)" : ""}
                            </span>
                            <span>{formatINR(p.charge)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h5 className="font-bold text-zinc-700 mb-1">Videographers</h5>
                      <ul className="space-y-1 text-zinc-600">
                        {(reportBudget.videographers || []).map((v, i) => (
                          <li key={v.id || i} className="flex justify-between">
                            <span>
                              {v.name} {v.isMe ? "(Me)" : ""}
                            </span>
                            <span>{formatINR(v.charge)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
    </div>
  );
}
