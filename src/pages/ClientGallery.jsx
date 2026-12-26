import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Lock, Eye, EyeOff, AlertCircle, ArrowLeft, Download, 
  Share2, X, ChevronLeft, ChevronRight, RefreshCw, ZoomIn,
  Heart, Check, Sparkles, Filter, Search, Camera, Copy,
  LayoutGrid, Grid, User, Users, Mail, UserCheck, ShieldCheck,
  ChevronDown, Layers, Play, Pause, Calendar, MapPin, Film
} from "lucide-react";
import SEO from "../components/SEO";
import { downloadPhotosAsZip } from "../utils/zipDownloader";
import { curateWeddingStory, curateGuestThreeTierSections, getOptimizedThumbnailUrl } from "../utils/aiCurator";
import { findEmbeddedGallery, EMBEDDED_GALLERIES } from "../data/embeddedGalleries";
import { safeStorage, getApiBase } from "../utils/safeStorage";

const FONT_MAP = {
  cormorant: "'Cormorant Garamond', serif",
  playfair: "'Playfair Display', serif",
  cinzel: "'Cinzel', serif",
  greatvibes: "'Great Vibes', cursive",
  alexbrush: "'Alex Brush', cursive",
  inter: "'Inter', sans-serif"
};

const USER_ROLES = [
  { id: "Bride", label: "Bride", icon: "👰", color: "#e0a899" },
  { id: "Groom", label: "Groom", icon: "🤵", color: "#38bdf8" },
  { id: "Guest", label: "Guest", icon: "✨", color: "#b4975a" }
];

const getObjectPositionStyle = (val) => {
  if (val === "top" || val === 0 || val === "0") return "center 0%";
  if (val === "bottom" || val === 100 || val === "100") return "center 100%";
  if (val === "center" || val === 50 || val === "50" || !val) return "center 50%";
  const num = Number(String(val).replace("%", ""));
  if (!isNaN(num)) return `center ${num}%`;
  return "center 50%";
};

const formatTitleCase = (str) => {
  if (!str) return "";
  return String(str).replace(/\b\w/g, char => char.toUpperCase());
};

const ClientGallery = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = typeof window !== "undefined" && window.location
    ? new URLSearchParams(location.search || window.location.search)
    : { get: () => null };

  const isDirectDownloadMode = searchParams.get("download") === "favorites" || 
                               searchParams.get("download") === "selections" || 
                               searchParams.get("mode") === "favorites";

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [explicitViewOverride, setExplicitViewOverride] = useState(() => {
    const p = searchParams.get("view") || searchParams.get("mode");
    if (p === "guest" || searchParams.get("guest") === "true") return "guest";
    if (p === "selection" || searchParams.get("selection") === "true") return "selection";
    return null;
  });

  // Viewer profile & session
  const [viewerName, setViewerName] = useState(() => safeStorage.getItem("dreamwed_viewer_name") || "");
  const [viewerEmail, setViewerEmail] = useState(() => safeStorage.getItem("dreamwed_viewer_email") || "");
  const [viewerRole, setViewerRole] = useState(() => safeStorage.getItem("dreamwed_viewer_role") || "Guest");
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(safeStorage.getItem(`dreamwed_viewer_user_${id}`) || "null");
    } catch (e) {
      return null;
    }
  });

  // Keep explicitViewOverride updated on URL change
  useEffect(() => {
    const p = searchParams.get("view") || searchParams.get("mode");
    if (p === "guest" || searchParams.get("guest") === "true") setExplicitViewOverride("guest");
    else if (p === "selection" || searchParams.get("selection") === "true") setExplicitViewOverride("selection");
  }, [location.search]);

  const [isLocked, setIsLocked] = useState(!isDirectDownloadMode && !currentUser);
  const [passcode, setPasscode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState("");
  
  // Gallery states
  const [meta, setMeta] = useState(null);
  const [gallery, setGallery] = useState(null);
  const [storyData, setStoryData] = useState(null);
  const [selectedPhotosData, setSelectedPhotosData] = useState(null);
  const [activePhoto, setActivePhoto] = useState(null);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState(() => new Set());
  const [selectionsDetail, setSelectionsDetail] = useState([]);
  const [filterMode, setFilterMode] = useState("all");
  const [saveStatus, setSaveStatus] = useState("");
  const [zippingState, setZippingState] = useState(null);
  const [activeSectionView, setActiveSectionView] = useState("story"); // 'story' | 'archive' | 'highlights'
  const [gridCols, setGridCols] = useState(3); // 2 | 3 | 4
  const [isSlideshowActive, setIsSlideshowActive] = useState(false);
  const [slideshowIndex, setSlideshowIndex] = useState(0);
  const [isSlideshowPlaying, setIsSlideshowPlaying] = useState(true);
  const [act3VisibleCount, setAct3VisibleCount] = useState(24);
  const [archiveVisibleCount, setArchiveVisibleCount] = useState(36);
  const syncTimeoutRef = useRef(null);
  const storyRef = useRef(null);

  const API_BASE = getApiBase();

  // 1. Fetch gallery info on mount
  useEffect(() => {
    let isMounted = true;
    const targetLookupId = id || "gallery-engagement-617";

    // Immediate embedded match for instantaneous zero-flash loading (strict ID match only)
    const urlCodeParam = searchParams.get("code") || searchParams.get("passcode") || searchParams.get("accessCode") || "";
    const exactEmbedded = id ? findEmbeddedGallery(id) : (urlCodeParam ? findEmbeddedGallery(urlCodeParam) : null);
    const initialEmbedded = exactEmbedded || (!id ? (EMBEDDED_GALLERIES.length > 0 ? EMBEDDED_GALLERIES[0] : null) : null);
    if (initialEmbedded && isMounted) {
      setMeta(initialEmbedded);
    }

    const fetchGallery = async () => {
      setLoading(true);
      setError("");

      // Direct download link mode
      if (isDirectDownloadMode) {
        try {
          const res = await fetch(`${API_BASE}/api/public/galleries/${id || targetLookupId}/selected-photos`).catch(() => null);
          if (res && res.ok) {
            const data = await res.json();
            if (isMounted) {
              const photoList = data.photos || [];
              const photoIdList = data.selectedPhotoIds || photoList.map(p => p.id);
              const photoIdSet = new Set(photoIdList);

              setSelectedPhotosData(data);
              setMeta(data);
              setGallery({
                ...data,
                photos: photoList,
                selectedPhotoIds: Array.from(photoIdSet)
              });
              setSelectedPhotoIds(photoIdSet);
              setSelectionsDetail(data.selectionsDetail || []);
              setIsLocked(false);
              setLoading(false);
              return;
            }
          }
        } catch (e) {}

        // Fallback for direct download mode
        if (initialEmbedded && isMounted) {
          const photoList = initialEmbedded.photos || [];
          const photoIdList = initialEmbedded.selectedPhotoIds || photoList.map(p => p.id);
          const photoIdSet = new Set(photoIdList);

          setSelectedPhotosData(initialEmbedded);
          setMeta(initialEmbedded);
          setGallery({
            ...initialEmbedded,
            photos: photoList,
            selectedPhotoIds: Array.from(photoIdSet)
          });
          setSelectedPhotoIds(photoIdSet);
          setSelectionsDetail(initialEmbedded.selectionsDetail || []);
          setIsLocked(false);
          setLoading(false);
        }
        return;
      }

      // Direct URL Passcode (?code=3233, ?code=5099) or Mode Auto-Unlock (?view=guest, ?view=selection)
      const urlCode = searchParams.get("code") || searchParams.get("passcode") || searchParams.get("accessCode") || "";
      const isGuestModeParam = searchParams.get("view") === "guest" || 
                               searchParams.get("mode") === "guest" || 
                               searchParams.get("guest") === "true";
      const isSelectionModeParam = searchParams.get("view") === "selection" || 
                                  searchParams.get("mode") === "selection" || 
                                  searchParams.get("selection") === "true";

      // 1. Check local storage first (instant on admin/author device)
      let localMatch = null;
      try {
        const localGals = JSON.parse(safeStorage.getItem("dreamwed_galleries") || "[]");
        localMatch = localGals.find(g => 
          g.id === (id || targetLookupId) || 
          (id && g.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') === id.toLowerCase()) ||
          (g.accessCode && g.accessCode === id)
        );
      } catch (e) {}

      // If local gallery has photos and user is auto-unlocking or guest:
      if (localMatch && localMatch.photos && localMatch.photos.length > 0 && isMounted) {
        const effectiveCode = urlCode || 
                              (isGuestModeParam ? (localMatch.guestCode || localMatch.accessCode) : "") ||
                              (isSelectionModeParam ? (localMatch.selectionCode || localMatch.accessCode) : "");

        if (effectiveCode || isGuestModeParam || isSelectionModeParam) {
          const cleanEff = String(effectiveCode || "").trim().toLowerCase();
          const gSel = String(localMatch.selectionCode || "").trim().toLowerCase();
          const isSel = isSelectionModeParam || cleanEff === gSel || cleanEff === String(localMatch.brideCode || "").trim().toLowerCase() || cleanEff === String(localMatch.groomCode || "").trim().toLowerCase();
          const storedRole = safeStorage.getItem("dreamwed_viewer_role");
          const resolvedRole = isSel ? (storedRole === "Groom" ? "Groom" : "Bride") : "Guest";

          setGallery(localMatch);
          setMeta(localMatch);
          setSelectedPhotoIds(new Set(localMatch.selectedPhotoIds || []));
          setSelectionsDetail(localMatch.selectionsDetail || []);
          if (localMatch.storyData) {
            setStoryData(localMatch.storyData);
          } else {
            const curated = curateWeddingStory({
              photos: localMatch.photos,
              groomName: localMatch.groomName,
              brideName: localMatch.brideName,
              galleryName: localMatch.name
            });
            setStoryData(curated);
          }

          const autoUser = {
            name: isSel ? (resolvedRole === "Bride" ? (localMatch.brideName || "Bride") : (localMatch.groomName || "Groom")) : "Guest",
            role: resolvedRole,
            isGuest: !isSel
          };
          setCurrentUser(autoUser);
          safeStorage.setItem(`dreamwed_viewer_user_${localMatch.id}`, JSON.stringify(autoUser));
          safeStorage.setItem(`dreamwed_passcode_${localMatch.id}`, effectiveCode || (isSel ? gSel : localMatch.guestCode));
          setIsLocked(false);
          setLoading(false);
          return;
        }
      }

      // 2. Embedded Pre-bundled Galleries (SAN, Engagement)
      if (initialEmbedded && isMounted) {
        const effectiveCode = urlCode || 
                              (isGuestModeParam ? (initialEmbedded?.guestCode || "3233") : "") ||
                              (isSelectionModeParam ? (initialEmbedded?.selectionCode || "5099") : "");

        if (effectiveCode || isGuestModeParam || isSelectionModeParam) {
          const cleanEff = String(effectiveCode || "").trim().toLowerCase();
          const gSel = String(initialEmbedded.selectionCode || "").trim().toLowerCase();
          const isSel = isSelectionModeParam || cleanEff === gSel || cleanEff === String(initialEmbedded.brideCode || "").trim().toLowerCase() || cleanEff === String(initialEmbedded.groomCode || "").trim().toLowerCase();
          const storedRole = safeStorage.getItem("dreamwed_viewer_role");
          const resolvedRole = isSel ? (storedRole === "Groom" ? "Groom" : "Bride") : "Guest";

          setGallery(initialEmbedded);
          setMeta(initialEmbedded);
          setSelectedPhotoIds(new Set(initialEmbedded.selectedPhotoIds || []));
          setSelectionsDetail(initialEmbedded.selectionsDetail || []);
          if (initialEmbedded.storyData) {
            setStoryData(initialEmbedded.storyData);
          } else if (initialEmbedded.photos && initialEmbedded.photos.length > 0) {
            const curated = curateWeddingStory({
              photos: initialEmbedded.photos,
              groomName: initialEmbedded.groomName,
              brideName: initialEmbedded.brideName,
              galleryName: initialEmbedded.name
            });
            setStoryData(curated);
          }

          const autoUser = {
            name: isSel ? (resolvedRole === "Bride" ? (initialEmbedded.brideName || "Bride") : (initialEmbedded.groomName || "Groom")) : "Guest",
            role: resolvedRole,
            isGuest: !isSel
          };
          setCurrentUser(autoUser);
          safeStorage.setItem(`dreamwed_viewer_user_${initialEmbedded.id}`, JSON.stringify(autoUser));
          safeStorage.setItem(`dreamwed_passcode_${initialEmbedded.id}`, effectiveCode || (isSel ? gSel : initialEmbedded.guestCode));
          setIsLocked(false);
          setLoading(false);
          return;
        }
      }

      // 3. Saved Passcode or URL Code Auto-Unlock via Remote Backend API
      let savedPasscode = "";
      let savedUser = null;
      try {
        savedPasscode = safeStorage.getItem(`dreamwed_passcode_${id || targetLookupId}`) || "";
        savedUser = JSON.parse(safeStorage.getItem(`dreamwed_viewer_user_${id || targetLookupId}`) || "null");
      } catch (e) {}

      const codeToAttempt = urlCode || savedPasscode || (isGuestModeParam ? (localMatch?.guestCode || "guest") : (isSelectionModeParam ? (localMatch?.selectionCode || "select") : ""));

      if (id && codeToAttempt && isMounted) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 6000);
          const res = await fetch(`${API_BASE}/api/public/galleries/${id}/unlock`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              accessCode: codeToAttempt,
              user: savedUser || { name: isSelectionModeParam ? "Bride" : "Guest", role: isSelectionModeParam ? "Bride" : "Guest" }
            }),
            signal: controller.signal
          }).catch(() => null);
          clearTimeout(timeoutId);

          if (res && res.ok) {
            const galData = await res.json();
            if (isMounted) {
              setGallery(galData);
              setMeta(galData);
              const targetKey = galData.id || id;
              const serverIds = Array.isArray(galData.selectedPhotoIds) ? galData.selectedPhotoIds : [];
              const serverDetail = Array.isArray(galData.selectionsDetail) ? galData.selectionsDetail : [];
              const reconciled = reconcileSelectionsWithLocal(targetKey, serverIds, serverDetail);
              setSelectedPhotoIds(new Set(reconciled.ids));
              setSelectionsDetail(reconciled.detail);
              if (reconciled.needsResync) {
                syncSelectionsToBackend(new Set(reconciled.ids), reconciled.detail, targetKey);
              }
              if (galData.storyData) {
                setStoryData(galData.storyData);
              } else if (galData.photos && galData.photos.length > 0) {
                const curated = curateWeddingStory({
                  photos: galData.photos,
                  groomName: galData.groomName,
                  brideName: galData.brideName,
                  galleryName: galData.name
                });
                setStoryData(curated);
              }
              const finalRole = galData.viewerRole || (isSelectionModeParam ? "Bride" : "Guest");
              setCurrentUser({ name: isSelectionModeParam ? (galData.brideName || "Bride") : "Guest", role: finalRole });
              setIsLocked(false);
              setLoading(false);
              return;
            }
          }
        } catch (e) {
          console.warn("Backend auto-unlock attempt:", e);
        }
      }

      // 4. Direct /gallery Root Route - Showcase
      if (!id && initialEmbedded && isMounted) {
        setMeta(initialEmbedded);
        setGallery(initialEmbedded);
        setCurrentUser(savedUser || {
          name: "Guest",
          role: "Guest",
          isGuest: true
        });
        const curated = curateWeddingStory({
          photos: initialEmbedded.photos || [],
          groomName: initialEmbedded.groomName,
          brideName: initialEmbedded.brideName,
          galleryName: initialEmbedded.name
        });
        setStoryData(curated);
        setIsLocked(false);
        setLoading(false);
        return;
      }

      // 5. Lock Screen for Local Gallery
      if (localMatch && isMounted) {
        setMeta(localMatch);
        setIsLocked(true);
        setLoading(false);
        return;
      }

      // 6. Lock Screen for Embedded Gallery
      if (initialEmbedded && isMounted) {
        setMeta(initialEmbedded);
        setIsLocked(true);
        setLoading(false);
        return;
      }

      // 7. Lock Screen for Custom Online Gallery (Fetch metadata from API)
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(`${API_BASE}/api/public/galleries/${id || targetLookupId}`, { signal: controller.signal }).catch(() => null);
        clearTimeout(timeoutId);
        if (res && res.ok) {
          const data = await res.json();
          if (isMounted) {
            setMeta(data);
            setIsLocked(true);
            setLoading(false);
            return;
          }
        }
      } catch (err) {}

      // 8. Static galleries.json Fallback
      try {
        const staticRes = await fetch("/data/galleries.json").catch(() => null);
        if (staticRes && staticRes.ok) {
          const staticGals = await staticRes.json();
          if (Array.isArray(staticGals)) {
            const match = staticGals.find(g => g.id === (id || targetLookupId) || g.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') === id);
            if (match && isMounted) {
              setMeta(match);
              setIsLocked(true);
              setLoading(false);
              return;
            }
          }
        }
      } catch (staticErr) {}

      if (isMounted && !localMatch) {
        setError("Gallery unavailable.");
      }

      if (isMounted) setLoading(false);
    };

    fetchGallery();
    return () => { isMounted = false; };
  }, [id, API_BASE, isDirectDownloadMode]);

  // Role permissions check - Priority to URL Selection Mode with Auto-Role
  const isCoupleUser = currentUser?.role === "Bride" || currentUser?.role === "Groom";
  const isCoupleSelectionMode = (explicitViewOverride === "selection") || (isCoupleUser && explicitViewOverride !== "guest");
  const isGuestMode = !isCoupleSelectionMode;

  // Auto-set couple identity when viewing in Selection Mode
  useEffect(() => {
    if (isCoupleSelectionMode && (!currentUser || currentUser.role === "Guest")) {
      const brideName = meta?.brideName || gallery?.brideName || "Bride";
      const coupleUser = {
        name: brideName,
        role: "Bride",
        isGuest: false
      };
      setCurrentUser(coupleUser);
      if (meta?.id || gallery?.id) {
        safeStorage.setItem(`dreamwed_viewer_user_${meta?.id || gallery?.id}`, JSON.stringify(coupleUser));
        safeStorage.setItem("dreamwed_viewer_role", "Bride");
      }
    }
  }, [isCoupleSelectionMode, meta?.brideName, gallery?.brideName, meta?.id, gallery?.id]);

  const allPhotos = gallery?.photos || meta?.photos || [];

  // Auto-curate story data if highlights is empty but photos are present
  useEffect(() => {
    if ((!storyData || !storyData.highlights || storyData.highlights.length === 0) && allPhotos.length > 0) {
      const curated = curateWeddingStory({
        photos: allPhotos,
        groomName: gallery?.groomName || meta?.groomName || "",
        brideName: gallery?.brideName || meta?.brideName || "",
        galleryName: gallery?.name || meta?.name || "Wedding Gallery"
      });
      setStoryData(curated);
    }
  }, [allPhotos.length, gallery?.id]);

  // Slideshow auto-advance timer
  useEffect(() => {
    let timer = null;
    if (isSlideshowActive && isSlideshowPlaying && allPhotos.length > 0) {
      timer = setInterval(() => {
        setSlideshowIndex(prev => (prev + 1) % allPhotos.length);
      }, 4500);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isSlideshowActive, isSlideshowPlaying, allPhotos.length]);

  // 2. Handle unlock with multi-tier passcode
  const handleUnlock = async (e, forceCode = null) => {
    if (e && e.preventDefault) e.preventDefault();
    const cleanCode = (forceCode !== null ? forceCode : passcode).trim();
    if (!cleanCode) {
      setError("Please enter the gallery access passcode.");
      return;
    }

    const lowerCode = cleanCode.toLowerCase();
    const cleanDigits = lowerCode.replace(/\D/g, "");

    const isSelectionCode = lowerCode.includes("select") || 
      (meta?.selectionCode && (lowerCode === String(meta.selectionCode).trim().toLowerCase() || (cleanDigits.length >= 2 && cleanDigits === String(meta.selectionCode).replace(/\D/g, "")))) ||
      (meta?.brideCode && lowerCode === String(meta.brideCode).trim().toLowerCase()) ||
      (meta?.groomCode && lowerCode === String(meta.groomCode).trim().toLowerCase());

    let targetRole = "Guest";
    if (lowerCode.includes("groom") || (isSelectionCode && (viewerRole === "Groom" || lowerCode.includes("groom")))) {
      targetRole = "Groom";
    } else if (lowerCode.includes("bride") || isSelectionCode) {
      targetRole = viewerRole === "Groom" ? "Groom" : "Bride";
    } else {
      targetRole = "Guest";
    }

    let cleanName = viewerName.trim();
    if (!cleanName) {
      if (targetRole === "Bride") cleanName = meta?.brideName || "Bride";
      else if (targetRole === "Groom") cleanName = meta?.groomName || "Groom";
      else cleanName = "Guest";
    }

    setUnlocking(true);
    setError("");

    const activeUserProfile = {
      name: cleanName,
      email: viewerEmail.trim(),
      role: targetRole
    };

    safeStorage.setItem("dreamwed_viewer_name", cleanName);
    safeStorage.setItem("dreamwed_viewer_email", viewerEmail.trim());
    safeStorage.setItem("dreamwed_viewer_role", targetRole);
    if (id) safeStorage.setItem(`dreamwed_viewer_user_${id}`, JSON.stringify(activeUserProfile));

    // 1. FAST-PATH: Resilient embedded & offline database check FIRST (0ms latency for mobile)
    try {
      const emb = id ? findEmbeddedGallery(id) : (findEmbeddedGallery(cleanCode) || (!id ? (EMBEDDED_GALLERIES.length > 0 ? EMBEDDED_GALLERIES[0] : null) : null));
      if (emb) {
        const gAcc = String(emb.accessCode || "").trim().toLowerCase();
        const gGuest = String(emb.guestCode || "").trim().toLowerCase();
        const gSel = String(emb.selectionCode || "").trim().toLowerCase();
        const gBride = String(emb.brideCode || "").trim().toLowerCase();
        const gGroom = String(emb.groomCode || "").trim().toLowerCase();

        const isGuestMatch = lowerCode === gGuest || lowerCode === gAcc;
        const isSelMatch = lowerCode === gSel || lowerCode === gBride || lowerCode === gGroom;

        if (isGuestMatch || isSelMatch) {
          const resolvedRole = isSelMatch 
            ? (viewerRole === "Groom" || lowerCode.includes("groom") ? "Groom" : "Bride")
            : "Guest";

          setGallery(emb);
          setMeta(emb);
          setSelectedPhotoIds(new Set(emb.selectedPhotoIds || []));
          setSelectionsDetail(emb.selectionsDetail || []);

          if (emb.storyData) {
            setStoryData(emb.storyData);
          } else {
            const curated = curateWeddingStory({
              photos: emb.photos || [],
              groomName: emb.groomName,
              brideName: emb.brideName,
              galleryName: emb.name
            });
            setStoryData(curated);
          }

          const finalUser = {
            ...activeUserProfile,
            role: resolvedRole
          };
          const targetKey = id || emb.id;
          if (targetKey) {
            safeStorage.setItem(`dreamwed_viewer_user_${targetKey}`, JSON.stringify(finalUser));
            safeStorage.setItem(`dreamwed_passcode_${targetKey}`, cleanCode);
          }

          setCurrentUser(finalUser);
          setIsLocked(false);
          if (!id) navigate(`/gallery/${emb.id}`, { replace: true });
          setUnlocking(false);
          return;
        }
      }

      // Check local storage gallery match
      const localGals = JSON.parse(safeStorage.getItem("dreamwed_galleries") || "[]");
      const localMatch = localGals.find(g => g.id === id || (id && g.name && g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === id.toLowerCase()));
      if (localMatch && localMatch.photos && localMatch.photos.length > 0) {
        const gAcc = String(localMatch.accessCode || "").trim().toLowerCase();
        const gGuest = String(localMatch.guestCode || "").trim().toLowerCase();
        const gSel = String(localMatch.selectionCode || "").trim().toLowerCase();
        const gBride = String(localMatch.brideCode || "").trim().toLowerCase();
        const gGroom = String(localMatch.groomCode || "").trim().toLowerCase();
        const isGuestMatch = lowerCode === gGuest || lowerCode === gAcc;
        const isSelMatch = lowerCode === gSel || lowerCode === gBride || lowerCode === gGroom || isSelectionCode;

        if (isGuestMatch || isSelMatch) {
          const resolvedRole = isSelMatch ? (viewerRole === "Groom" ? "Groom" : "Bride") : "Guest";
          setGallery(localMatch);
          setMeta(localMatch);
          setSelectedPhotoIds(new Set(localMatch.selectedPhotoIds || []));
          setSelectionsDetail(localMatch.selectionsDetail || []);
          if (localMatch.storyData) {
            setStoryData(localMatch.storyData);
          } else {
            const curated = curateWeddingStory({
              photos: localMatch.photos,
              groomName: localMatch.groomName,
              brideName: localMatch.brideName,
              galleryName: localMatch.name
            });
            setStoryData(curated);
          }
          const finalUser = { ...activeUserProfile, role: resolvedRole };
          if (id) {
            safeStorage.setItem(`dreamwed_viewer_user_${id}`, JSON.stringify(finalUser));
            safeStorage.setItem(`dreamwed_passcode_${id}`, cleanCode);
          }
          setCurrentUser(finalUser);
          setIsLocked(false);
          setUnlocking(false);
          return;
        }
      }
    } catch (offlineErr) {
      console.warn("Offline unlock fast-path skipped:", offlineErr);
    }

    // 2. Try Live API unlock (for dynamic / online-created galleries)
    try {
      const targetId = id || cleanCode;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const res = await fetch(`${API_BASE}/api/public/galleries/${targetId}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          accessCode: cleanCode,
          user: activeUserProfile
        }),
        signal: controller.signal
      }).catch(() => null);
      clearTimeout(timeoutId);

      if (res && res.ok) {
        const galData = await res.json();
        setGallery(galData);
        setMeta(galData);
        const targetKeyForSel = galData.id || id;
        const serverIds = Array.isArray(galData.selectedPhotoIds) ? galData.selectedPhotoIds : [];
        const serverDetail = Array.isArray(galData.selectionsDetail) ? galData.selectionsDetail : [];
        const reconciled = reconcileSelectionsWithLocal(targetKeyForSel, serverIds, serverDetail);
        setSelectedPhotoIds(new Set(reconciled.ids));
        setSelectionsDetail(reconciled.detail);
        if (reconciled.needsResync) {
          syncSelectionsToBackend(new Set(reconciled.ids), reconciled.detail, targetKeyForSel);
        }
        
        if (galData.storyData) {
          setStoryData(galData.storyData);
        } else if (galData.photos && galData.photos.length > 0) {
          const curated = curateWeddingStory({
            photos: galData.photos,
            groomName: galData.groomName,
            brideName: galData.brideName,
            galleryName: galData.name
          });
          setStoryData(curated);
        }

        const finalUser = {
          ...activeUserProfile,
          role: galData.viewerRole || targetRole
        };
        const targetKey = id || galData.id;
        if (targetKey) {
          safeStorage.setItem(`dreamwed_viewer_user_${targetKey}`, JSON.stringify(finalUser));
          safeStorage.setItem(`dreamwed_passcode_${targetKey}`, cleanCode);
        }

        // Update local gallery cache with synced photos
        try {
          const localGals = JSON.parse(safeStorage.getItem("dreamwed_galleries") || "[]");
          const idx = localGals.findIndex(g => g.id === galData.id);
          if (idx >= 0) {
            localGals[idx] = { ...localGals[idx], ...galData };
          } else {
            localGals.push(galData);
          }
          safeStorage.setItem("dreamwed_galleries", JSON.stringify(localGals));
        } catch (e) {}

        setCurrentUser(finalUser);
        setIsLocked(false);
        if (!id) navigate(`/gallery/${galData.id}`, { replace: true });
        setUnlocking(false);
        return;
      }
    } catch (apiErr) {
      console.warn("Backend unlock error:", apiErr);
    }

    setError("Incorrect access passcode. Please verify your 4-digit code.");
    setUnlocking(false);
  };

  const handleSwitchPerson = () => {
    if (id) {
      safeStorage.removeItem(`dreamwed_viewer_user_${id}`);
      safeStorage.removeItem(`dreamwed_passcode_${id}`);
    }
    safeStorage.removeItem("dreamwed_viewer_role");
    safeStorage.removeItem("dreamwed_viewer_name");
    safeStorage.removeItem("dreamwed_viewer_email");
    setCurrentUser(null);
    setViewerRole("Guest");
    setViewerName("");
    setExplicitViewOverride(null);
    setIsLocked(true);
    setPasscode("");
  };

  // 3. Selection sync (dedicated localStorage backup + backend cloud sync)
  const getLocalSelectionsKey = (galId) => `dreamwed_selections_${galId}`;

  const readLocalSelections = (galId) => {
    if (!galId) return null;
    try {
      const raw = safeStorage.getItem(getLocalSelectionsKey(galId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.selectedPhotoIds)) {
        return {
          ids: parsed.selectedPhotoIds,
          detail: Array.isArray(parsed.selectionsDetail) ? parsed.selectionsDetail : []
        };
      }
    } catch (e) {}
    return null;
  };

  const writeLocalSelections = (galId, idsArray, detailArray) => {
    if (!galId) return;
    try {
      safeStorage.setItem(getLocalSelectionsKey(galId), JSON.stringify({
        selectedPhotoIds: idsArray,
        selectionsDetail: detailArray,
        updatedAt: new Date().toISOString()
      }));
    } catch (e) {}
  };

  const reconcileSelectionsWithLocal = (galId, serverIds, serverDetail) => {
    const cleanServerIds = Array.isArray(serverIds) ? serverIds : [];
    const cleanServerDetail = Array.isArray(serverDetail) ? serverDetail : [];
    if (cleanServerIds.length > 0 || cleanServerDetail.length > 0) {
      writeLocalSelections(galId, cleanServerIds, cleanServerDetail);
      return { ids: cleanServerIds, detail: cleanServerDetail, needsResync: false };
    }
    const local = readLocalSelections(galId);
    if (local && (local.ids.length > 0 || local.detail.length > 0)) {
      return { ids: local.ids, detail: local.detail, needsResync: true };
    }
    return { ids: [], detail: [], needsResync: false };
  };

  const syncSelectionsToBackend = (newIdsSet, newDetailList, explicitTargetId = null) => {
    setSaveStatus("saving");
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);

    const selectedArray = Array.from(newIdsSet);
    const targetId = explicitTargetId || gallery?.id || id;
    writeLocalSelections(targetId, selectedArray, newDetailList);

    syncTimeoutRef.current = setTimeout(async () => {
      try {
        const localGals = JSON.parse(safeStorage.getItem("dreamwed_galleries") || "[]");
        const updated = localGals.map(g => {
          if (g.id === gallery?.id || g.id === id) {
            return { 
              ...g, 
              selectedPhotoIds: selectedArray,
              selectionsDetail: newDetailList
            };
          }
          return g;
        });
        safeStorage.setItem("dreamwed_galleries", JSON.stringify(updated));
      } catch (e) {}

      try {
        if (!targetId) {
          setSaveStatus("error");
          return;
        }
        const res = await fetch(`${API_BASE}/api/public/galleries/${targetId}/selections`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            selectedPhotoIds: selectedArray,
            selectionsDetail: newDetailList
          })
        });
        if (!res.ok) {
          setSaveStatus("error");
          return;
        }
        const data = await res.json().catch(() => ({}));
        setSaveStatus(data && data.persistedToCloud === false ? "local" : "saved");
        if (data && data.persistedToCloud !== false) {
          setTimeout(() => setSaveStatus(""), 3000);
        }
      } catch (e) {
        setSaveStatus("error");
      }
    }, 600);
  };

  const toggleHeartPhoto = (photoId, e) => {
    if (e) e.stopPropagation();
    if (!photoId) return;

    if (isGuestMode) {
      alert("✨ Guest Viewing Mode Active\n\nPhoto selection for the wedding album is reserved for the 👰 Bride and 🤵 Groom using the Selection Passcode.");
      return;
    }

    const user = currentUser || { name: viewerName || (viewerRole === "Bride" ? "Bride" : "Groom"), email: viewerEmail || "", role: viewerRole || "Bride" };

    const alreadyLikedByMe = selectionsDetail.some(s => 
      s.photoId === photoId && 
      (s.user?.name?.toLowerCase() === user.name?.toLowerCase() || (s.user?.email && s.user?.email === user.email))
    );

    let nextDetail = [];
    if (alreadyLikedByMe) {
      nextDetail = selectionsDetail.filter(s => 
        !(s.photoId === photoId && (s.user?.name?.toLowerCase() === user.name?.toLowerCase() || (s.user?.email && s.user?.email === user.email)))
      );
    } else {
      nextDetail = [
        ...selectionsDetail,
        { photoId, user, timestamp: new Date().toISOString() }
      ];
    }

    setSelectionsDetail(nextDetail);
    const nextIdsSet = new Set(nextDetail.map(s => s.photoId));
    setSelectedPhotoIds(nextIdsSet);
    syncSelectionsToBackend(nextIdsSet, nextDetail);
  };

  const getUsersForPhoto = (photoId) => {
    return selectionsDetail.filter(s => s.photoId === photoId).map(s => s.user).filter(Boolean);
  };

  const isLikedByMe = (photoId) => {
    if (!currentUser) return selectedPhotoIds.has(photoId);
    return selectionsDetail.some(s => 
      s.photoId === photoId && 
      (s.user?.name?.toLowerCase() === currentUser.name?.toLowerCase() || (s.user?.email && s.user?.email === currentUser.email))
    );
  };

  // 1-Click ZIP Downloader
  const handleDownloadZipPackage = async (photosToDownload, zipPrefix = "") => {
    if (!photosToDownload || photosToDownload.length === 0) {
      alert("No photos to download.");
      return;
    }

    try {
      setZippingState({ isZipping: true, percent: 5, status: `Packaging ${photosToDownload.length} photos into ZIP...` });
      await downloadPhotosAsZip({
        photos: photosToDownload,
        galleryName: (meta?.name || gallery?.name || "Dreamwed_Wedding") + (zipPrefix ? `_${zipPrefix}` : ""),
        groomName: meta?.groomName || gallery?.groomName || "",
        brideName: meta?.brideName || gallery?.brideName || "",
        apiBase: API_BASE,
        onProgress: (p) => setZippingState({ isZipping: true, percent: p.percent, status: p.status })
      });
      setZippingState({ isZipping: false, percent: 100, status: "✅ ZIP Downloaded Successfully!" });
      setTimeout(() => setZippingState(null), 3500);
    } catch (err) {
      alert("Failed to create ZIP: " + err.message);
      setZippingState(null);
    }
  };

  // Active theme styling
  const activeColor = (isLocked ? meta?.coverColor : (gallery?.coverColor || meta?.coverColor)) || "#b4975a";
  const activeFontKey = (isLocked ? meta?.coverFont : (gallery?.coverFont || meta?.coverFont)) || "cormorant";
  const activeFontFamily = FONT_MAP[activeFontKey] || FONT_MAP.cormorant;
  const rawAlign = (isLocked ? meta?.coverAlign : (gallery?.coverAlign || meta?.coverAlign)) ?? "50%";
  const activePositionStyle = getObjectPositionStyle(rawAlign);

  const heroImage = (gallery?.coverUrl || meta?.coverUrl) || storyData?.heroImage || (allPhotos[0]?.url) || "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1600";
  
  const highlights = React.useMemo(() => {
    return (storyData?.highlights && storyData.highlights.length > 0) 
      ? storyData.highlights 
      : (allPhotos.length > 0 ? allPhotos.slice(0, Math.min(28, allPhotos.length)) : []);
  }, [storyData?.highlights, allPhotos]);

  const chapters = React.useMemo(() => {
    return (storyData?.chapters && storyData.chapters.length > 0)
      ? storyData.chapters
      : (allPhotos.length > 0 ? [{
          id: "chapter-all",
          title: "The Wedding Story",
          subtitle: `${formatTitleCase(gallery?.name || meta?.name || "Wedding Highlights")}`,
          description: "A cinematic collection of cherished memories and timeless moments.",
          photos: allPhotos.slice(0, 42)
        }] : []);
  }, [storyData?.chapters, allPhotos, gallery?.name, meta?.name]);

  // 3-Tier AI Sections exclusively for Guest Mode
  const guestTiers = React.useMemo(() => {
    return curateGuestThreeTierSections(allPhotos, formatTitleCase(gallery?.name || meta?.name || "Wedding"));
  }, [allPhotos, gallery?.name, meta?.name]);

  const scrollToGuestAct = (actId) => {
    const el = document.getElementById(actId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const myPicks = React.useMemo(() => {
    return allPhotos.filter(p => isLikedByMe(p.id));
  }, [allPhotos, selectedPhotoIds, selectionsDetail, currentUser]);

  const bridePicks = React.useMemo(() => {
    return allPhotos.filter(p => selectionsDetail.some(s => s.photoId === p.id && (s.user?.role === "Bride" || s.role === "Bride")));
  }, [allPhotos, selectionsDetail]);

  const groomPicks = React.useMemo(() => {
    return allPhotos.filter(p => selectionsDetail.some(s => s.photoId === p.id && (s.user?.role === "Groom" || s.role === "Groom")));
  }, [allPhotos, selectionsDetail]);

  const displayedPhotos = React.useMemo(() => {
    if (filterMode === "my") return myPicks;
    if (filterMode === "all-favorites") return allPhotos.filter(p => selectedPhotoIds.has(p.id));
    if (filterMode === "Bride") return bridePicks;
    if (filterMode === "Groom") return groomPicks;
    if (filterMode === "highlights") return highlights;
    return allPhotos;
  }, [filterMode, myPicks, allPhotos, selectedPhotoIds, bridePicks, groomPicks, highlights]);

  // Single Photo Showcase Navigation
  const handlePrevPhoto = (e) => {
    if (e) e.stopPropagation();
    if (!displayedPhotos || displayedPhotos.length === 0 || !activePhoto) return;
    const currentIndex = displayedPhotos.findIndex(p => p.id === activePhoto.id);
    if (currentIndex > 0) setActivePhoto(displayedPhotos[currentIndex - 1]);
    else setActivePhoto(displayedPhotos[displayedPhotos.length - 1]);
  };

  const handleNextPhoto = (e) => {
    if (e) e.stopPropagation();
    if (!displayedPhotos || displayedPhotos.length === 0 || !activePhoto) return;
    const currentIndex = displayedPhotos.findIndex(p => p.id === activePhoto.id);
    if (currentIndex < displayedPhotos.length - 1) setActivePhoto(displayedPhotos[currentIndex + 1]);
    else setActivePhoto(displayedPhotos[0]);
  };

  // Mobile Touch Swipe Navigation (Left/Right)
  const [touchStartX, setTouchStartX] = useState(null);
  const handleTouchStart = (e) => {
    if (e.touches && e.touches.length > 0) {
      setTouchStartX(e.touches[0].clientX);
    }
  };
  const handleTouchEnd = (e) => {
    if (touchStartX === null) return;
    if (e.changedTouches && e.changedTouches.length > 0) {
      const touchEndX = e.changedTouches[0].clientX;
      const diff = touchStartX - touchEndX;
      if (diff > 45) {
        handleNextPhoto(); // Swiped left -> Next
      } else if (diff < -45) {
        handlePrevPhoto(); // Swiped right -> Prev
      }
    }
    setTouchStartX(null);
  };

  // Editorial Bento Mosaic Card Renderer
  const renderMosaicCard = (photo, customClass = "h-full", isFocalHero = false, badgeText = "") => {
    if (!photo) return null;
    const isLiked = isLikedByMe(photo.id);
    const thumbUrl = getOptimizedThumbnailUrl(photo.url, isFocalHero ? 800 : 500);

    return (
      <div 
        key={photo.id || photo.url}
        onClick={() => setActivePhoto(photo)}
        style={{ willChange: "transform" }}
        className={`group relative rounded-2xl overflow-hidden bg-zinc-900 border cursor-pointer shadow-xl transition-all duration-300 hover:border-[#b4975a]/70 hover:shadow-2xl active:scale-[0.99] select-none ${customClass} ${
          isFocalHero ? "border-[#b4975a]/40 ring-1 ring-[#b4975a]/25" : "border-zinc-800/80"
        }`}
      >
        <img 
          src={thumbUrl} 
          alt="Editorial Wedding Frame"
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          fetchPriority="low"
          onError={(e) => {
            if (photo.url && e.target.src !== photo.url) {
              e.target.src = photo.url;
            } else if (!e.target.dataset.fallback) {
              e.target.dataset.fallback = "true";
              const matchId = (photo.url || "").match(/id=([a-zA-Z0-9_-]+)/);
              if (matchId && matchId[1]) {
                e.target.src = `https://drive.google.com/thumbnail?id=${matchId[1]}&sz=w800`;
              } else {
                e.target.src = "/images/deepak.jpg";
              }
            }
          }}
        />

        {/* Top Left Badges: Key Moment & Member Selection attribution */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1 items-center z-20 pointer-events-none max-w-[75%]">
          {(isFocalHero || badgeText) && (
            <span className="bg-black/80 backdrop-blur-md text-amber-300 border border-amber-500/30 text-[8px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full shadow-lg flex items-center gap-1 font-mono">
              <Sparkles size={9} /> {badgeText || "Featured"}
            </span>
          )}

          {/* Member Selection Pills (Bride / Groom) */}
          {isCoupleSelectionMode && getUsersForPhoto(photo.id).length > 0 && (
            getUsersForPhoto(photo.id).map((u, uIdx) => (
              <span 
                key={uIdx}
                className={`text-[8px] font-bold px-2 py-0.5 rounded-full shadow-md flex items-center gap-1 border ${
                  u.role === 'Bride' ? 'bg-pink-600/95 text-white border-pink-400/50 shadow-pink-600/30' : 
                  u.role === 'Groom' ? 'bg-sky-600/95 text-white border-sky-400/50 shadow-sky-600/30' : 
                  'bg-red-600 text-white border-red-400/50'
                }`}
              >
                {u.role === 'Bride' ? '👰' : u.role === 'Groom' ? '🤵' : '❤️'} {u.name}
              </span>
            ))
          )}
        </div>

        {/* Heart Selection Button - Exclusive to Bride & Groom */}
        {isCoupleSelectionMode && (
          <button
            onClick={(e) => toggleHeartPhoto(photo.id, e)}
            title={isLiked ? "Remove from album picks" : `Select as ${currentUser?.role || "Couple"}`}
            className={`absolute top-3 right-3 p-2.5 rounded-full transition-all duration-300 z-30 cursor-pointer shadow-xl ${
              isLiked 
                ? "bg-red-500 text-white scale-110 shadow-red-500/50" 
                : "bg-black/60 backdrop-blur-md text-white/80 hover:text-red-400 hover:scale-110 border border-white/10"
            }`}
          >
            <Heart size={14} className={isLiked ? "fill-white text-white" : "text-white"} />
          </button>
        )}

        {/* Hover / Touch to Fullscreen indicator */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between p-3.5 pointer-events-none">
          <span className="text-[10px] text-zinc-300 font-mono">Tap for Fullscreen</span>
          <span className="bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 border border-white/15">
            <ZoomIn size={11} /> View
          </span>
        </div>
      </div>
    );
  };

  // Dynamic Adaptive Editorial Bento Cluster Engine (Matches Luxury Photography Magazines)
  const renderBentoClusters = (photosList, sectionKey = "bento") => {
    if (!photosList || photosList.length === 0) return null;

    // Strict URL deduplication within this display container
    const seen = new Set();
    const uniqueList = [];
    for (const p of photosList) {
      if (!p || !p.url) continue;
      const key = String(p.url).trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        uniqueList.push(p);
      }
    }

    if (uniqueList.length === 0) return null;

    // 1 Photo: Grand Hero Feature
    if (uniqueList.length === 1) {
      return (
        <div key={`${sectionKey}-single`} className="max-w-4xl mx-auto h-[360px] sm:h-[500px]">
          {renderMosaicCard(uniqueList[0], "h-full", true, "⭐ Key Moment")}
        </div>
      );
    }

    // 2 Photos: Balanced Editorial Diptych Duo
    if (uniqueList.length === 2) {
      return (
        <div key={`${sectionKey}-diptych`} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5">
          <div className="h-[320px] sm:h-[440px]">{renderMosaicCard(uniqueList[0], "h-full", true, "⭐ Featured")}</div>
          <div className="h-[320px] sm:h-[440px]">{renderMosaicCard(uniqueList[1], "h-full", false, "Portrait")}</div>
        </div>
      );
    }

    // 3 Photos: Editorial Triptych
    if (uniqueList.length === 3) {
      return (
        <div key={`${sectionKey}-triptych`} className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-5">
          <div className="h-[300px] sm:h-[380px]">{renderMosaicCard(uniqueList[0], "h-full", true, "⭐ Featured")}</div>
          <div className="h-[300px] sm:h-[380px]">{renderMosaicCard(uniqueList[1], "h-full", false, "Portrait")}</div>
          <div className="h-[300px] sm:h-[380px]">{renderMosaicCard(uniqueList[2], "h-full", false, "Portrait")}</div>
        </div>
      );
    }

    // 4 Photos: 1 Grand Feature (Left) + 3-Grid (Right)
    if (uniqueList.length === 4) {
      return (
        <div key={`${sectionKey}-quad`} className="grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-5 items-stretch">
          <div className="col-span-12 md:col-span-7 h-[340px] sm:h-[420px]">
            {renderMosaicCard(uniqueList[0], "h-full", true, "⭐ Key Moment")}
          </div>
          <div className="col-span-12 md:col-span-5 grid grid-cols-1 sm:grid-cols-3 md:grid-cols-1 gap-3.5 h-[340px] sm:h-[420px]">
            <div className="h-full">{renderMosaicCard(uniqueList[1], "h-full")}</div>
            <div className="h-full">{renderMosaicCard(uniqueList[2], "h-full")}</div>
            <div className="h-full">{renderMosaicCard(uniqueList[3], "h-full")}</div>
          </div>
        </div>
      );
    }

    // 5 Photos: 1 Grand Feature (Left) + 2x2 Grid (Right)
    if (uniqueList.length === 5) {
      return (
        <div key={`${sectionKey}-pent`} className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 items-stretch">
          <div className="col-span-12 lg:col-span-6 h-[340px] sm:h-[420px] lg:h-[480px]">
            {renderMosaicCard(uniqueList[0], "h-full", true, "⭐ Key Moment")}
          </div>
          <div className="col-span-12 lg:col-span-6 grid grid-cols-2 gap-3.5 h-[340px] sm:h-[420px] lg:h-[480px]">
            <div className="h-full">{renderMosaicCard(uniqueList[1], "h-full")}</div>
            <div className="h-full">{renderMosaicCard(uniqueList[2], "h-full")}</div>
            <div className="h-full">{renderMosaicCard(uniqueList[3], "h-full")}</div>
            <div className="h-full">{renderMosaicCard(uniqueList[4], "h-full")}</div>
          </div>
        </div>
      );
    }

    // 6 Photos: 2 Large (Top) + 4 (Bottom)
    if (uniqueList.length === 6) {
      return (
        <div key={`${sectionKey}-hex`} className="space-y-3.5 sm:space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5">
            <div className="h-[280px] sm:h-[360px]">{renderMosaicCard(uniqueList[0], "h-full", true, "⭐ Key Moment")}</div>
            <div className="h-[280px] sm:h-[360px]">{renderMosaicCard(uniqueList[1], "h-full", false, "Featured")}</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-5">
            <div className="h-[180px] sm:h-[240px]">{renderMosaicCard(uniqueList[2], "h-full")}</div>
            <div className="h-[180px] sm:h-[240px]">{renderMosaicCard(uniqueList[3], "h-full")}</div>
            <div className="h-[180px] sm:h-[240px]">{renderMosaicCard(uniqueList[4], "h-full")}</div>
            <div className="h-[180px] sm:h-[240px]">{renderMosaicCard(uniqueList[5], "h-full")}</div>
          </div>
        </div>
      );
    }

    // 7+ Photos: Full 7-Photo 3-Column Magazine Bento Clusters
    const clusters = [];
    for (let i = 0; i < uniqueList.length; i += 7) {
      clusters.push(uniqueList.slice(i, i + 7));
    }

    return (
      <div className="space-y-4 sm:space-y-5 lg:space-y-6">
        {clusters.map((cluster, cIdx) => {
          const isAlternate = cIdx % 2 === 1;
          const p0 = cluster[0];
          const p1 = cluster[1];
          const p2 = cluster[2];
          const p3 = cluster[3];
          const p4 = cluster[4];
          const p5 = cluster[5];
          const p6 = cluster[6];

          if (cluster.length < 4) {
            return (
              <div 
                key={`${sectionKey}-cluster-${cIdx}`} 
                style={{ contentVisibility: "auto", containIntrinsicSize: "0 340px" }}
                className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 lg:gap-5"
              >
                {cluster.map((p, idx) => (
                  <div key={p.id || idx} className="h-[280px] sm:h-[340px]">
                    {renderMosaicCard(p, "h-full", idx === 0, idx === 0 ? "Featured" : "")}
                  </div>
                ))}
              </div>
            );
          }

          return (
            <div 
              key={`${sectionKey}-bento-cluster-${cIdx}`} 
              style={{ contentVisibility: "auto", containIntrinsicSize: "0 420px" }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3.5 sm:gap-4 lg:gap-5 items-stretch"
            >
              {/* COLUMN 1: Large Featured Card (Top) + 2 Sub-Cards (Bottom) */}
              <div className={`col-span-1 md:col-span-2 lg:col-span-6 xl:col-span-5 flex flex-col gap-3.5 sm:gap-4 lg:gap-5 ${isAlternate ? "lg:order-3" : "lg:order-1"}`}>
                {p0 && (
                  <div className="h-[260px] sm:h-[320px] md:h-[360px] lg:h-[400px]">
                    {renderMosaicCard(p0, "h-full", true, "⭐ Key Moment")}
                  </div>
                )}
                {(p1 || p2) && (
                  <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:gap-5 h-[140px] sm:h-[160px] md:h-[180px] lg:h-[200px]">
                    {p1 && renderMosaicCard(p1, "h-full")}
                    {p2 && renderMosaicCard(p2, "h-full")}
                  </div>
                )}
              </div>

              {/* COLUMN 2: Top Landscape + Bottom Tall Portrait */}
              <div className="col-span-1 md:col-span-1 lg:col-span-3 xl:col-span-3.5 xl:col-span-3 flex flex-col gap-3.5 sm:gap-4 lg:gap-5 lg:order-2">
                {p3 && (
                  <div className="h-[140px] sm:h-[160px] md:h-[180px] lg:h-[200px]">
                    {renderMosaicCard(p3, "h-full")}
                  </div>
                )}
                {p4 && (
                  <div className="h-[260px] sm:h-[320px] md:h-[360px] lg:h-[400px]">
                    {renderMosaicCard(p4, "h-full", false, "Portrait")}
                  </div>
                )}
              </div>

              {/* COLUMN 3: Top Landscape + Bottom Tall Portrait */}
              <div className={`col-span-1 md:col-span-1 lg:col-span-3 xl:col-span-4 flex flex-col gap-3.5 sm:gap-4 lg:gap-5 ${isAlternate ? "lg:order-1" : "lg:order-3"}`}>
                {p5 && (
                  <div className="h-[140px] sm:h-[160px] md:h-[180px] lg:h-[200px]">
                    {renderMosaicCard(p5, "h-full")}
                  </div>
                )}
                {p6 && (
                  <div className="h-[260px] sm:h-[320px] md:h-[360px] lg:h-[400px]">
                    {renderMosaicCard(p6, "h-full", false, "Portrait")}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!activePhoto) return;
      if (e.key === "ArrowLeft") handlePrevPhoto(e);
      if (e.key === "ArrowRight") handleNextPhoto(e);
      if (e.key === "Escape") setActivePhoto(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePhoto, displayedPhotos]);

  const scrollToStory = () => {
    if (storyRef.current) {
      storyRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleShareGallery = () => {
    if (navigator.share) {
      navigator.share({
        title: `${meta?.name || "Dreamwed"} Wedding Gallery`,
        text: `Experience the private wedding story of ${meta?.name || "Dreamwed Stories"}.`,
        url: window.location.href,
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert("📋 Gallery link copied to clipboard!\nShare this with family & friends to explore the cinematic story.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center text-white font-light p-6">
        <RefreshCw size={36} className="animate-spin text-[#b4975a] mb-4" />
        <p className="text-zinc-400 text-xs tracking-widest uppercase font-mono">Curating Cinematic Wedding Story...</p>
      </div>
    );
  }

  // =========================================================
  // 1. LOCK SCREEN / GUEST, BRIDE & GROOM MULTI-TIER LOGIN
  // =========================================================
  if (isLocked) {
    return (
      <div className="relative min-h-screen bg-zinc-950 flex items-center justify-center p-4 sm:p-6 overflow-hidden selection:bg-[#b4975a] selection:text-black">
        <SEO 
          title={`${meta?.name || "Private"} Gallery | Dreamwed Stories`}
          description="View private cinematic wedding deliverables curated by Dreamwed Stories."
          noindex={true}
        />

        {/* Cinematic Backdrop */}
        <div 
          className="absolute inset-0 bg-cover scale-105 filter blur-[6px] brightness-30 opacity-60 transition-all duration-1000"
          style={{ 
            backgroundImage: `url(${heroImage})`,
            backgroundPosition: activePositionStyle
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-zinc-950/85" />

        {/* Lock Modal */}
        <div className="relative w-full max-w-lg bg-zinc-950/90 backdrop-blur-2xl border border-zinc-800/80 p-6 sm:p-9 rounded-[36px] shadow-[0_20px_70px_rgba(0,0,0,0.85)] text-center space-y-5 z-10">
          <div className="flex flex-col items-center space-y-2">
            <img 
              src="/appIcon.png" 
              alt="Dreamwed Stories" 
              className="w-14 h-14 object-contain filter drop-shadow-[0_4px_20px_rgba(255,255,255,0.25)]" 
            />
            <span style={{ color: activeColor }} className="uppercase font-bold tracking-[0.3em] text-[9px] block">
              Dreamwed Stories &bull; Cinematic Gallery
            </span>
          </div>

          {/* Couple Cover Banner */}
          <div className="relative h-44 sm:h-52 w-full rounded-2xl overflow-hidden border border-zinc-800/80 shadow-inner group">
            <img 
              src={heroImage} 
              alt="Wedding Hero" 
              referrerPolicy="no-referrer"
              style={{ objectPosition: activePositionStyle }}
              className="w-full h-full object-cover brightness-85 group-hover:scale-105 transition-transform duration-700" 
              onError={(e) => {
                e.target.src = "/images/bride_christian_white.jpg";
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent flex flex-col justify-end p-5 text-center items-center">
              <span style={{ color: activeColor }} className="text-[8px] uppercase font-bold tracking-[0.25em] mb-1 block">
                {id ? "Private Wedding Experience" : "Signature Wedding Collection"}
              </span>
              <h2 style={{ fontFamily: activeFontFamily }} className="text-2xl sm:text-3xl text-white font-light leading-tight">
                {id && meta?.groomName && meta?.brideName ? (
                  <>
                    <span>{meta.groomName}</span>{" "}
                    <span style={{ color: activeColor }} className="italic font-serif">&amp;</span>{" "}
                    <span>{meta.brideName}</span>
                  </>
                ) : (
                  <span>{id ? (meta?.name || meta?.groomName || "Wedding Gallery") : "Dreamwed Wedding Stories"}</span>
                )}
              </h2>
              {id && meta?.weddingDate && (
                <span className="text-zinc-400 text-[10px] tracking-wider mt-1">
                  {meta.weddingDate}
                </span>
              )}
            </div>
          </div>

          {/* Quick 1-Tap Access for All Guests & Family */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                const codeToUse = meta?.guestCode || meta?.accessCode || "3233";
                setPasscode(codeToUse);
                handleUnlock(null, codeToUse);
              }}
              className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500/25 via-[#d1a852]/30 to-amber-500/25 hover:from-amber-500/40 hover:to-amber-500/40 border border-[#d1a852]/60 text-amber-300 font-bold text-xs sm:text-sm rounded-xl uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-500/10 active:scale-[0.98]"
            >
              <Sparkles size={16} className="text-amber-400 animate-pulse" />
              <span>✨ Enter Guest AI Story (Code: {meta?.guestCode || meta?.accessCode || "3233"})</span>
            </button>

            {meta?.selectionCode && (
              <button
                type="button"
                onClick={() => {
                  const sCode = meta.selectionCode;
                  setPasscode(sCode);
                  handleUnlock(null, sCode);
                }}
                className="w-full py-3 px-4 bg-gradient-to-r from-rose-500/20 via-pink-500/20 to-rose-500/20 hover:from-rose-500/35 hover:to-rose-500/35 border border-rose-500/40 text-rose-300 font-bold text-xs sm:text-sm rounded-xl uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-[0.98]"
              >
                <span>💍 Couple Album Selection Mode (Code: {meta.selectionCode})</span>
              </button>
            )}
          </div>

          <div className="relative flex items-center justify-center my-2">
            <div className="border-t border-zinc-800 w-full"></div>
            <span className="bg-zinc-950 px-3 text-[9px] text-zinc-500 uppercase font-mono tracking-widest shrink-0">
              OR CLIENT PASSCODE
            </span>
            <div className="border-t border-zinc-800 w-full"></div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleUnlock} className="space-y-4 text-left">
            {/* Passcode input with dynamic code-type indicator */}
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="text-[9px] uppercase font-bold text-zinc-400 tracking-wider block">
                  {id ? "Gallery Passcode" : "Client / Guest Passcode"} <span className="text-red-400">*</span>
                </label>
                <span className="text-[9px] font-medium" style={{ color: activeColor }}>
                  {(meta?.selectionCode && passcode.trim() === String(meta.selectionCode).trim()) || passcode.toLowerCase().includes("select")
                    ? "💍 Selection Passcode Detected"
                    : ((meta?.guestCode && passcode.trim() === String(meta.guestCode).trim()) || (meta?.accessCode && passcode.trim() === String(meta.accessCode).trim()) || passcode.toLowerCase().includes("guest")
                      ? "✨ Guest Passcode Detected"
                      : (id ? "Enter Passcode" : "Enter Passcode or Click Explore"))}
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? "text" : "password"}
                  value={passcode}
                  onChange={(e) => { setPasscode(e.target.value); if (error) setError(""); }}
                  placeholder="e.g. 4371 or your private passcode"
                  className="w-full bg-zinc-900/90 border border-zinc-700/80 rounded-xl px-3.5 py-2.5 pr-10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#b4975a] font-mono tracking-wider font-bold"
                  required
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 p-1 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            {/* If Selection Code is detected or typed, ask who is selecting (Bride / Groom) */}
            {(passcode.trim().toLowerCase().includes("select") || 
              (meta?.selectionCode && passcode.trim().toLowerCase() === String(meta.selectionCode).trim().toLowerCase()) ||
              (meta?.brideCode && passcode.trim().toLowerCase() === String(meta.brideCode).trim().toLowerCase()) ||
              (meta?.groomCode && passcode.trim().toLowerCase() === String(meta.groomCode).trim().toLowerCase())) && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 bg-gradient-to-br from-pink-950/40 via-zinc-900 to-sky-950/40 border border-amber-500/30 rounded-2xl space-y-3"
              >
                <div className="text-center space-y-1">
                  <span className="text-[10px] uppercase font-bold text-amber-300 tracking-wider flex items-center justify-center gap-1 font-mono">
                    💍 Album Selection Lounge
                  </span>
                  <p className="text-xs text-zinc-200 font-semibold">
                    Who is selecting photos today?
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setViewerRole("Bride");
                      if (meta?.brideName) setViewerName(meta.brideName);
                    }}
                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      viewerRole === "Bride"
                        ? "bg-gradient-to-b from-pink-600 to-rose-700 text-white border-pink-400 shadow-lg shadow-pink-600/30 ring-2 ring-pink-400/60 scale-102"
                        : "bg-zinc-900/90 border-zinc-800 text-zinc-400 hover:text-white hover:border-pink-500/40"
                    }`}
                  >
                    <span className="text-2xl">👰</span>
                    <strong className="text-xs font-bold block text-white">Bride</strong>
                    <span className="text-[10px] opacity-80 truncate max-w-full">
                      {meta?.brideName || "The Bride"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setViewerRole("Groom");
                      if (meta?.groomName) setViewerName(meta.groomName);
                    }}
                    className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      viewerRole === "Groom"
                        ? "bg-gradient-to-b from-sky-600 to-blue-700 text-white border-sky-400 shadow-lg shadow-sky-600/30 ring-2 ring-sky-400/60 scale-102"
                        : "bg-zinc-900/90 border-zinc-800 text-zinc-400 hover:text-white hover:border-sky-500/40"
                    }`}
                  >
                    <span className="text-2xl">🤵</span>
                    <strong className="text-xs font-bold block text-white">Groom</strong>
                    <span className="text-[10px] opacity-80 truncate max-w-full">
                      {meta?.groomName || "The Groom"}
                    </span>
                  </button>
                </div>
              </motion.div>
            )}

            {/* Name input */}
            <div className="space-y-1">
              <label className="text-[9px] uppercase font-bold text-zinc-400 tracking-wider block">
                {(passcode.trim().toLowerCase().includes("select") || (meta?.selectionCode && passcode.trim().toLowerCase() === meta.selectionCode.toLowerCase()))
                  ? "Your Name (Bride / Groom)"
                  : "Your Name (Optional for Guests)"}
              </label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={viewerName}
                  onChange={(e) => { setViewerName(e.target.value); if (error) setError(""); }}
                  placeholder={(passcode.trim().toLowerCase().includes("select") || (meta?.selectionCode && passcode.trim().toLowerCase() === meta.selectionCode.toLowerCase()))
                    ? (viewerRole === "Bride" ? "e.g. Parvathi (Bride)" : "e.g. Akash (Groom)")
                    : "e.g. Rahul (Guest)"}
                  className="w-full bg-zinc-900/90 border border-zinc-700/80 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#b4975a]"
                />
                <User size={14} className="absolute right-3.5 text-zinc-500 pointer-events-none" />
              </div>
            </div>

            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-950/40 border border-red-800/50 p-2.5 rounded-xl flex items-center gap-2 text-red-300 text-xs"
              >
                <AlertCircle size={13} className="flex-shrink-0 text-red-400" />
                <span>{error}</span>
              </motion.div>
            )}

            <button
              type="submit"
              disabled={unlocking || !passcode.trim()}
              style={{ backgroundColor: activeColor, color: "#09090b" }}
              className="w-full py-3.5 font-bold rounded-xl text-xs uppercase tracking-[0.18em] transition-all duration-300 disabled:opacity-50 hover:brightness-110 shadow-lg shadow-black/40 flex items-center justify-center gap-2 cursor-pointer mt-2"
            >
              {unlocking ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Unlocking Cinematic Gallery...</span>
                </>
              ) : (
                <>
                  <Lock size={14} />
                  <span>Enter Wedding Story</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================
  // 2. MAIN CINEMATIC CLIENT EXPERIENCE
  // =========================================================
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col selection:bg-[#b4975a] selection:text-black">
      <SEO 
        title={`${gallery?.groomName && gallery?.brideName ? `${gallery.groomName} & ${gallery.brideName}` : (gallery?.name || "Wedding")} | Dreamwed Stories`}
        description="A cinematic wedding photography journey curated by Dreamwed Stories."
        noindex={true}
      />

      {/* Sticky Top Luxury Header */}
      <header className="border-b border-zinc-850/80 bg-zinc-950/90 backdrop-blur-xl sticky top-0 z-40 px-3 sm:px-8 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link 
            to="/"
            className="p-1.5 sm:p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors shrink-0"
            title="Home"
          >
            <ArrowLeft size={14} className="sm:w-[15px] sm:h-[15px]" />
          </Link>
          <div className="min-w-0">
            <h1 
              style={{ fontFamily: activeFontFamily }} 
              className="text-sm sm:text-lg md:text-xl text-white font-medium leading-tight truncate max-w-[110px] xs:max-w-[150px] sm:max-w-md"
            >
              {gallery?.groomName && gallery?.brideName 
                ? `${formatTitleCase(gallery.groomName)} & ${formatTitleCase(gallery.brideName)}` 
                : formatTitleCase(gallery?.name || "Wedding Gallery")}
            </h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span style={{ color: activeColor }} className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider shrink-0">
                Dreamwed Stories
              </span>
              {currentUser && (
                <span className="text-[8px] sm:text-[9px] bg-zinc-900 text-zinc-300 px-1.5 sm:px-2.5 py-0.5 rounded-full border border-zinc-800 flex items-center gap-1 shadow-sm shrink-0">
                  <span>{USER_ROLES.find(r => r.id === currentUser.role)?.icon || "👤"}</span>
                  <strong className="text-white hidden xs:inline">
                    {currentUser.name && currentUser.name.toLowerCase() !== currentUser.role?.toLowerCase() && currentUser.name.toLowerCase() !== "guest"
                      ? `${currentUser.name} (${currentUser.role})`
                      : currentUser.role || "Guest"}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* View Switcher Tabs & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Mode Switcher Pill (ONLY VISIBLE TO BRIDE / GROOM / COUPLE) */}
          {isCoupleUser && (
            <div className="flex items-center bg-zinc-900/90 border border-zinc-800 rounded-xl p-0.5 text-xs shrink-0">
              <button
                onClick={() => {
                  setExplicitViewOverride("guest");
                  const url = new URL(window.location.href);
                  url.searchParams.set("view", "guest");
                  window.history.replaceState({}, "", url.toString());
                }}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 text-[10px] sm:text-[11px] ${
                  isGuestMode
                    ? "bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Sparkles size={10} className={isGuestMode ? "fill-zinc-950 text-zinc-950" : "text-amber-400"} />
                <span>Guest<span className="hidden sm:inline"> (AI Story)</span></span>
              </button>

              <button
                onClick={() => {
                  setExplicitViewOverride("selection");
                  const url = new URL(window.location.href);
                  url.searchParams.set("view", "selection");
                  window.history.replaceState({}, "", url.toString());
                }}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1 text-[10px] sm:text-[11px] ${
                  isCoupleSelectionMode
                    ? "bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Heart size={10} className={isCoupleSelectionMode ? "fill-white text-white" : "text-pink-400"} />
                <span>Selection<span className="hidden sm:inline"> ({selectedPhotoIds.size})</span></span>
              </button>
            </div>
          )}

          {/* Navigation Tabs for All Viewers */}
          <div className="flex items-center bg-zinc-900/90 border border-zinc-800 rounded-xl p-0.5 sm:p-1 text-xs shrink-0">
            <button
              onClick={() => { setActiveSectionView("story"); scrollToStory(); }}
              className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all cursor-pointer font-bold text-[10px] sm:text-xs ${
                activeSectionView === "story" ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"
              }`}
            >
              Story Flow
            </button>

            {isGuestMode ? (
              <>
                {guestTiers.top25BestPhotos.length > 0 && (
                  <button
                    onClick={() => { setActiveSectionView("story"); scrollToGuestAct("guest-act-1"); }}
                    className="px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer font-bold text-[10px] sm:text-xs text-zinc-400 hover:text-amber-300 hover:bg-zinc-800/60"
                  >
                    Top 25
                  </button>
                )}
                {guestTiers.ritualGroupPhotos.length > 0 && (
                  <button
                    onClick={() => { setActiveSectionView("story"); scrollToGuestAct("guest-act-2"); }}
                    className="px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer font-bold text-[10px] sm:text-xs text-zinc-400 hover:text-amber-300 hover:bg-zinc-800/60"
                  >
                    Rituals
                  </button>
                )}
                {guestTiers.restOfPhotos.length > 0 && (
                  <button
                    onClick={() => { setActiveSectionView("story"); scrollToGuestAct("guest-act-3"); }}
                    className="hidden sm:inline-block px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer font-bold text-[10px] sm:text-xs text-zinc-400 hover:text-amber-300 hover:bg-zinc-800/60"
                  >
                    Full Archive
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveSectionView("highlights")}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all cursor-pointer font-bold text-[10px] sm:text-xs ${
                    activeSectionView === "highlights" ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Highlights ({highlights.length})
                </button>
                <button
                  onClick={() => setActiveSectionView("archive")}
                  className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all cursor-pointer font-bold text-[10px] sm:text-xs flex items-center gap-1.5 ${
                    activeSectionView === "archive" ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Heart size={11} className={selectedPhotoIds.size > 0 ? "fill-red-500 text-red-500" : ""} />
                  <span>Archive</span>
                  <span className="text-[9px] opacity-75 font-mono hidden sm:inline">👰 {bridePicks.length} • 🤵 {groomPicks.length}</span>
                </button>
              </>
            )}
          </div>

          <button 
            onClick={() => setIsShareModalOpen(true)}
            className="p-2 sm:px-3 sm:py-2 bg-gradient-to-r from-amber-500/20 to-[#b4975a]/20 hover:from-amber-500 hover:to-[#b4975a] text-amber-300 hover:text-zinc-950 rounded-xl border border-amber-500/30 transition-all text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
            title="Share 2 dedicated gallery links (Guest AI vs Couple Selection)"
          >
            <Share2 size={13} /> <span className="hidden md:inline">Invite Links</span>
          </button>

          <button
            onClick={handleSwitchPerson}
            className="p-2 sm:px-2.5 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white rounded-xl border border-zinc-800 text-[10px] font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
            title="Re-enter passcode or switch viewer"
          >
            <Lock size={13} className="text-[#b4975a]" />
            <span className="hidden md:inline">Re-enter Code</span>
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* 2.0. PRODUCTION & EDITOR LOUNGE (DIRECT SHARE LINK ONLY) */}
      {/* ========================================================= */}
      {isDirectDownloadMode && (
        <div className="bg-gradient-to-r from-amber-950/90 via-zinc-900 to-amber-950/90 border-b border-amber-500/30 px-4 sm:px-8 py-3.5 sticky top-[57px] z-30 shadow-2xl">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
            <div className="space-y-0.5">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-widest flex items-center gap-1.5 font-mono">
                <span>🎨</span> Production &amp; Editor Portal
              </span>
              <p className="text-xs text-zinc-300 font-light">
                Client Selected Photos for Album Design &amp; Retouching ({Math.max(selectedPhotoIds.size, allPhotos.length)} Total Available)
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {bridePicks.length > 0 && (
                <button
                  disabled={zippingState?.isZipping}
                  onClick={() => handleDownloadZipPackage(bridePicks, "Bride_Selections")}
                  className="px-3 py-1.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-md transition-all"
                >
                  <Download size={12} /> 👰 Bride ZIP ({bridePicks.length})
                </button>
              )}

              {groomPicks.length > 0 && (
                <button
                  disabled={zippingState?.isZipping}
                  onClick={() => handleDownloadZipPackage(groomPicks, "Groom_Selections")}
                  className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-md transition-all"
                >
                  <Download size={12} /> 🤵 Groom ZIP ({groomPicks.length})
                </button>
              )}

              <button
                disabled={zippingState?.isZipping || allPhotos.length === 0}
                onClick={() => {
                  const allSelected = (selectedPhotoIds.size > 0 && allPhotos.some(p => selectedPhotoIds.has(p.id)))
                    ? allPhotos.filter(p => selectedPhotoIds.has(p.id))
                    : allPhotos;
                  handleDownloadZipPackage(allSelected, "All_Client_Selections");
                }}
                className="px-4 py-1.5 bg-[#b4975a] hover:bg-[#c5a86b] text-zinc-950 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg transition-all"
              >
                <Download size={13} /> ⚡ Download All Selections ZIP ({Math.max(selectedPhotoIds.size, allPhotos.length)})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real-time ZIP Compression Progress Bar */}
      {zippingState && (
        <div className="bg-zinc-900/95 border-b border-zinc-800 px-6 py-3 sticky top-[57px] z-30 shadow-xl">
          <div className="max-w-xl mx-auto space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="text-zinc-200 font-medium flex items-center gap-2">
                <RefreshCw size={12} className="animate-spin text-[#b4975a]" /> {zippingState.status}
              </span>
              <span className="text-[#b4975a] font-mono font-bold">{zippingState.percent}%</span>
            </div>
            <div className="w-full bg-zinc-950 rounded-full h-2 overflow-hidden border border-zinc-800">
              <div 
                className="bg-gradient-to-r from-[#b4975a] to-amber-300 h-full rounded-full transition-all duration-300"
                style={{ width: `${zippingState.percent}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2.1. CINEMATIC HERO OPENING */}
      {/* ========================================================= */}
      <section className="relative h-[92vh] sm:h-screen w-full flex items-center justify-center overflow-hidden">
        {/* Full-bleed hero image with slow zoom effect */}
        <motion.div 
          initial={{ scale: 1.05 }}
          animate={{ scale: 1 }}
          transition={{ duration: 3, ease: "easeOut" }}
          className="absolute inset-0 bg-cover bg-center brightness-75"
          style={{ 
            backgroundImage: `url(${heroImage})`,
            backgroundPosition: activePositionStyle
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-black/60" />

        {/* Luxury Typography Overlay */}
        <div className="relative z-10 text-center max-w-4xl px-6 space-y-4">
          <motion.span 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            style={{ color: activeColor }}
            className="uppercase font-bold tracking-[0.35em] text-[10px] sm:text-xs block"
          >
            The Wedding Journey
          </motion.span>

          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            style={{ fontFamily: activeFontFamily }} 
            className="text-4xl sm:text-7xl md:text-8xl text-white font-light tracking-wide leading-tight capitalize"
          >
            {gallery?.groomName && gallery?.brideName ? (
              <>
                <span>{formatTitleCase(gallery.groomName)}</span>{" "}
                <span style={{ color: activeColor }} className="italic font-serif">&amp;</span>{" "}
                <span>{formatTitleCase(gallery.brideName)}</span>
              </>
            ) : (
              formatTitleCase(gallery?.name || "Dreamwed Stories")
            )}
          </motion.h1>

          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="flex items-center justify-center gap-4 text-xs text-zinc-300 font-light"
          >
            {gallery?.weddingDate && (
              <span className="flex items-center gap-1.5">
                <Calendar size={13} style={{ color: activeColor }} />
                {gallery.weddingDate}
              </span>
            )}
            {gallery?.location && (
              <span className="flex items-center gap-1.5">
                <MapPin size={13} style={{ color: activeColor }} />
                {gallery.location}
              </span>
            )}
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="pt-6 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              onClick={scrollToStory}
              className="px-6 py-3.5 rounded-full bg-white/10 hover:bg-white text-white hover:text-zinc-950 border border-white/25 backdrop-blur-md transition-all text-xs font-bold uppercase tracking-[0.2em] flex items-center gap-2.5 cursor-pointer shadow-2xl"
            >
              <span>Explore The Story</span>
              <ChevronDown size={14} />
            </button>

            <button
              onClick={() => {
                setSlideshowIndex(0);
                setIsSlideshowPlaying(true);
                setIsSlideshowActive(true);
              }}
              className="px-6 py-3.5 rounded-full bg-[#b4975a]/20 hover:bg-[#b4975a] text-white hover:text-zinc-950 border border-[#b4975a]/40 backdrop-blur-md transition-all text-xs font-bold uppercase tracking-[0.18em] flex items-center gap-2 cursor-pointer shadow-2xl"
            >
              <Play size={13} className="fill-current" />
              <span>Play Slideshow</span>
            </button>
          </motion.div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 2.2. MAIN STORY PRESENTATION                               */}
      {/* GUEST MODE: 3 AI Curated Acts (10% Couple, Groups, Rest)   */}
      {/* SELECTION MODE: Editorial Highlights + Chapters (Couple)  */}
      {/* ========================================================= */}
      <div ref={storyRef} className="max-w-7xl mx-auto px-4 sm:px-8 py-16 space-y-16">
        {isGuestMode ? (
          /* ========================================================= */
          /* GUEST MODE: 3 DEDICATED AI-CURATED SECTIONS              */
          /* 1. ~10% Couple & Solo Portraits First (AI)               */
          /* 2. Function & Ceremony + Group & Family Photos Next (AI)  */
          /* 3. The Complete Celebration Canvas / Rest of Photos (AI)  */
          /* ========================================================= */
          <div className="space-y-28">
            {/* TIER 1: TOP 25 BEST PHOTOS (NO REPEATS) */}
            {guestTiers.top25BestPhotos.length > 0 && (
              <div id="guest-act-1" className="space-y-8 scroll-mt-24">
                <div className="text-center max-w-2xl mx-auto space-y-3 px-2">
                  <div style={{ color: activeColor }} className="text-[9px] sm:text-[10px] uppercase font-bold tracking-[0.2em] sm:tracking-[0.25em] flex items-center justify-center gap-1.5 font-mono text-center">
                    <Sparkles size={11} className="shrink-0" />
                    <span>AI VISION &bull; TOP {guestTiers.top25BestPhotos.length} BEST MOMENTS (0 REPEATS)</span>
                  </div>
                  <h2 style={{ fontFamily: activeFontFamily }} className="text-2xl sm:text-4xl md:text-5xl text-white font-light">
                    The Best <span style={{ color: activeColor }} className="italic font-serif">Curated Moments</span>
                  </h2>
                  <p className="text-zinc-400 text-xs sm:text-sm font-light leading-relaxed">
                    Curated with AI Face Recognition &amp; Visual Clustering. Every photo is the single best shot from each distinct pose—strictly zero duplicate bursts.
                  </p>
                  <div style={{ backgroundColor: `${activeColor}80` }} className="w-12 h-[1px] mx-auto mt-4" />
                </div>

                {renderBentoClusters(guestTiers.top25BestPhotos, "guest-tier-top25")}
              </div>
            )}

            {/* TIER 2: RITUALS, CEREMONY & GROUP PHOTOS */}
            {guestTiers.ritualGroupPhotos.length > 0 && (
              <div id="guest-act-2" className="space-y-8 pt-12 border-t border-zinc-850/80 scroll-mt-24">
                <div className="text-center max-w-2xl mx-auto space-y-3 px-2">
                  <div style={{ color: activeColor }} className="text-[9px] sm:text-[10px] uppercase font-bold tracking-[0.2em] sm:tracking-[0.25em] flex items-center justify-center gap-1.5 font-mono text-center">
                    <Users size={12} className="shrink-0" />
                    <span>AI CURATED &bull; RITUALS &amp; GROUP MOMENTS</span>
                  </div>
                  <h2 style={{ fontFamily: activeFontFamily }} className="text-2xl sm:text-4xl md:text-5xl text-white font-light">
                    Rituals, Stage &amp; <span style={{ color: activeColor }} className="italic font-serif">Group Memories</span>
                  </h2>
                  <p className="text-zinc-400 text-xs sm:text-sm font-light leading-relaxed">
                    The sacred vows, arrival ceremonies, family blessings, and cherished group portraits with all loved guests.
                  </p>
                  <div style={{ backgroundColor: `${activeColor}80` }} className="w-12 h-[1px] mx-auto mt-4" />
                </div>

                {renderBentoClusters(guestTiers.ritualGroupPhotos, "guest-tier-rituals")}
              </div>
            )}

            {/* TIER 3: FULL STORY & ALL REMAINING MEMORIES */}
            {guestTiers.restOfPhotos.length > 0 && (
              <div id="guest-act-3" className="space-y-8 pt-12 border-t border-zinc-850/80 scroll-mt-24">
                <div className="text-center max-w-2xl mx-auto space-y-3 px-2">
                  <div style={{ color: activeColor }} className="text-[9px] sm:text-[10px] uppercase font-bold tracking-[0.2em] sm:tracking-[0.25em] flex items-center justify-center gap-1.5 font-mono text-center">
                    <Camera size={12} className="shrink-0" />
                    <span>AI CURATED &bull; COMPLETE STORY ARCHIVE</span>
                  </div>
                  <h2 style={{ fontFamily: activeFontFamily }} className="text-2xl sm:text-4xl md:text-5xl text-white font-light">
                    The Full <span style={{ color: activeColor }} className="italic font-serif">Story &amp; Candids</span>
                  </h2>
                  <p className="text-zinc-400 text-xs sm:text-sm font-light leading-relaxed">
                    Every joyful laugh, party celebration, candid expression, and complete memory across the celebration.
                  </p>
                  <div style={{ backgroundColor: `${activeColor}80` }} className="w-12 h-[1px] mx-auto mt-4" />
                </div>

                {renderBentoClusters(guestTiers.restOfPhotos.slice(0, act3VisibleCount), "guest-tier-rest")}

                {guestTiers.restOfPhotos.length > act3VisibleCount && (
                  <div className="text-center pt-6">
                    <button
                      onClick={() => setAct3VisibleCount(prev => prev + 24)}
                      className="px-6 py-3 bg-zinc-900/90 hover:bg-[#b4975a] hover:text-zinc-950 text-amber-300 border border-amber-500/40 rounded-full font-bold text-xs uppercase tracking-widest shadow-xl transition-all cursor-pointer flex items-center gap-2 mx-auto active:scale-95"
                    >
                      <span>Explore More Moments ({guestTiers.restOfPhotos.length - act3VisibleCount} remaining)</span>
                      <ChevronDown size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* ========================================================= */
          /* COUPLE SELECTION MODE: Highlights + Chapters (Unaffected) */
          /* ========================================================= */
          <>
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span style={{ color: activeColor }} className="text-[10px] uppercase font-bold tracking-[0.3em]">
                Editorial Highlights
              </span>
              <h2 style={{ fontFamily: activeFontFamily }} className="text-3xl sm:text-5xl text-white font-light">
                Best <span style={{ color: activeColor }} className="italic font-serif">Moments</span>
              </h2>
              <p className="text-zinc-400 text-xs sm:text-sm font-light leading-relaxed">
                A curated selection of the most meaningful, emotionally resonant frames from the entire celebration.
              </p>
              <div style={{ backgroundColor: `${activeColor}80` }} className="w-12 h-[1px] mx-auto mt-4" />
            </div>

            {/* Asymmetric Editorial Bento Highlights Mosaic */}
            {renderBentoClusters(highlights, "highlights")}

            {/* Cinematic Story Chapters */}
            {chapters.length > 0 && (
              <div className="space-y-24 pt-10">
                {chapters.map((chapter, cIdx) => (
                  <div key={chapter.id || cIdx} className="space-y-8">
                    <div className="border-l-2 border-[#b4975a] pl-5 space-y-1.5 max-w-2xl">
                      <span style={{ color: activeColor }} className="text-[10px] uppercase font-bold tracking-[0.25em] block">
                        Chapter 0{cIdx + 1} &bull; {chapter.subtitle}
                      </span>
                      <h3 style={{ fontFamily: activeFontFamily }} className="text-2xl sm:text-4xl text-white font-light">
                        {chapter.title}
                      </h3>
                      <p className="text-zinc-400 text-xs sm:text-sm font-light italic leading-relaxed pt-1">
                        "{chapter.description}"
                      </p>
                    </div>

                    {renderBentoClusters(chapter.photos, `chapter-${cIdx}`)}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ========================================================= */}
        {/* 2.4. FULL WEDDING ARCHIVE (EXCLUSIVE TO BRIDE & GROOM SELECTION) */}
        {/* ========================================================= */}
        {isCoupleSelectionMode && (
          <div className="space-y-8 pt-12 border-t border-zinc-850">
            <div className="text-center max-w-xl mx-auto space-y-2">
              <span style={{ color: activeColor }} className="text-[10px] uppercase font-bold tracking-[0.25em]">
                Album Selection Lounge
              </span>
              <h3 style={{ fontFamily: activeFontFamily }} className="text-3xl sm:text-4xl text-white font-light">
                Select Your <span style={{ color: activeColor }} className="italic font-serif">Album Picks</span>
              </h3>
              <p className="text-zinc-400 text-xs font-light">
                Logged in as <strong>{currentUser?.role === 'Bride' ? (meta?.brideName || 'Bride') : (meta?.groomName || 'Groom')} ({currentUser?.role})</strong> &bull; Tap the heart on photos you want in your final wedding album.
              </p>
            </div>

            {/* KPI Live Selection Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-4xl mx-auto">
              <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl text-center space-y-1 shadow-lg">
                <span className="text-[9px] uppercase font-bold text-zinc-400 tracking-wider">Total Album Picks</span>
                <div className="text-2xl sm:text-3xl font-bold text-white font-mono">{selectedPhotoIds.size}</div>
                <span className="text-[10px] text-zinc-500 font-mono">Combined List</span>
              </div>
              <div className="bg-pink-950/20 border border-pink-800/40 p-3.5 rounded-2xl text-center space-y-1 shadow-lg">
                <span className="text-[9px] uppercase font-bold text-pink-300 tracking-wider">👰 Bride's Picks</span>
                <div className="text-2xl sm:text-3xl font-bold text-pink-400 font-mono">{bridePicks.length}</div>
                <span className="text-[10px] text-pink-300/70 truncate block">{meta?.brideName || "Bride"}</span>
              </div>
              <div className="bg-sky-950/20 border border-sky-800/40 p-3.5 rounded-2xl text-center space-y-1 shadow-lg">
                <span className="text-[9px] uppercase font-bold text-sky-300 tracking-wider">🤵 Groom's Picks</span>
                <div className="text-2xl sm:text-3xl font-bold text-sky-400 font-mono">{groomPicks.length}</div>
                <span className="text-[10px] text-sky-300/70 truncate block">{meta?.groomName || "Groom"}</span>
              </div>
              <div className="bg-amber-950/20 border border-amber-800/40 p-3.5 rounded-2xl text-center space-y-1 shadow-lg">
                <span className="text-[9px] uppercase font-bold text-amber-300 tracking-wider">💖 Mutual Favorites</span>
                <div className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono">
                  {allPhotos.filter(p => selectionsDetail.some(s => s.photoId === p.id && (s.user?.role === "Bride" || s.role === "Bride")) && selectionsDetail.some(s => s.photoId === p.id && (s.user?.role === "Groom" || s.role === "Groom"))).length}
                </div>
                <span className="text-[10px] text-amber-300/70">Selected by Both</span>
              </div>
            </div>

            {/* Filter Pills & Grid Layout Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-zinc-900/60 p-3.5 rounded-2xl border border-zinc-800">
              {/* Filter Buttons */}
              <div className="flex items-center flex-wrap gap-2">
                <button
                  onClick={() => setFilterMode("all")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    filterMode === "all" ? "bg-white text-black shadow-md" : "bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
                  }`}
                >
                  All ({allPhotos.length})
                </button>

                <button
                  onClick={() => setFilterMode("highlights")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterMode === "highlights" ? "bg-amber-400 text-zinc-950 shadow-md font-bold" : "bg-zinc-900 text-zinc-400 hover:text-amber-400 border border-zinc-800"
                  }`}
                >
                  <span>✨ Highlights ({highlights.length})</span>
                </button>

                <button
                  onClick={() => setFilterMode("my")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterMode === "my" ? "bg-red-500 text-white shadow-md shadow-red-500/30" : "bg-zinc-900 text-zinc-400 hover:text-red-400 border border-zinc-800"
                  }`}
                >
                  <Heart size={12} className={myPicks.length > 0 ? "fill-current" : ""} />
                  My Picks ({myPicks.length})
                </button>

                <button
                  onClick={() => setFilterMode("all-favorites")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterMode === "all-favorites" ? "bg-[#b4975a] text-zinc-950 shadow-md" : "bg-zinc-900 text-zinc-400 hover:text-[#b4975a] border border-zinc-800"
                  }`}
                >
                  <Users size={12} />
                  Couple Picks ({selectedPhotoIds.size})
                </button>

                {bridePicks.length > 0 && (
                  <button
                    onClick={() => setFilterMode("Bride")}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      filterMode === "Bride" ? "bg-pink-600 text-white shadow-md" : "bg-zinc-900 text-pink-300 hover:text-white border border-pink-900/40"
                    }`}
                  >
                    <span>👰 Bride ({bridePicks.length})</span>
                  </button>
                )}

                {groomPicks.length > 0 && (
                  <button
                    onClick={() => setFilterMode("Groom")}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      filterMode === "Groom" ? "bg-sky-600 text-white shadow-md" : "bg-zinc-900 text-sky-300 hover:text-white border border-sky-900/40"
                    }`}
                  >
                    <span>🤵 Groom ({groomPicks.length})</span>
                  </button>
                )}
              </div>

              {/* Grid Column Layout Switcher */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">Layout:</span>
                <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl p-1 text-xs">
                  <button
                    onClick={() => setGridCols(2)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${gridCols === 2 ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"}`}
                    title="2-Column View"
                  >
                    2 Col
                  </button>
                  <button
                    onClick={() => setGridCols(3)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${gridCols === 3 ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"}`}
                    title="3-Column View"
                  >
                    3 Col
                  </button>
                  <button
                    onClick={() => setGridCols(4)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${gridCols === 4 ? "bg-white text-black shadow-sm" : "text-zinc-400 hover:text-white"}`}
                    title="4-Column Grid"
                  >
                    4 Col
                  </button>
                </div>
              </div>
            </div>

            {/* Archive Grid */}
            {displayedPhotos.length > 0 ? (
              <div className="space-y-8">
                <div className={
                  gridCols === 2
                    ? "grid grid-cols-1 sm:grid-cols-2 gap-6"
                    : gridCols === 4
                    ? "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
                    : "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5"
                }>
                  {displayedPhotos.slice(0, archiveVisibleCount).map((photo, index) => {
                    const usersWhoLiked = getUsersForPhoto(photo.id);
                    const likedByMe = isLikedByMe(photo.id);

                    return (
                      <div 
                        key={photo.id || index}
                        style={{ willChange: "transform" }}
                        className={`group relative bg-zinc-900 border rounded-2xl overflow-hidden cursor-pointer aspect-[4/5] shadow-lg transition-all duration-300 ${
                          likedByMe ? "border-red-500/60 ring-1 ring-red-500/30" : "border-zinc-800/80 hover:border-[#b4975a]/50"
                        }`}
                        onClick={() => setActivePhoto(photo)}
                      >
                        <img 
                          src={getOptimizedThumbnailUrl(photo.url, 600)} 
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          fetchPriority="low"
                          alt={`Archive photo ${index + 1}`}
                          onError={(e) => {
                            if (photo.url && e.target.src !== photo.url) {
                              e.target.src = photo.url;
                            } else if (!e.target.dataset.fallback) {
                              e.target.dataset.fallback = "true";
                              const matchId = (photo.url || "").match(/id=([a-zA-Z0-9_-]+)/);
                              if (matchId && matchId[1]) {
                                e.target.src = `https://drive.google.com/thumbnail?id=${matchId[1]}&sz=w800`;
                              }
                            }
                          }}
                        />

                        {/* ❤️ Heart Favorite Button */}
                        <button
                          onClick={(e) => toggleHeartPhoto(photo.id, e)}
                          className={`absolute top-3 right-3 p-2.5 rounded-full transition-all duration-300 z-30 cursor-pointer shadow-xl ${
                            likedByMe 
                              ? "bg-red-500 text-white scale-110 shadow-red-500/50" 
                              : "bg-black/60 backdrop-blur-md text-white/80 hover:text-red-400 border border-white/10"
                          }`}
                        >
                          <Heart size={14} className={likedByMe ? "fill-white text-white" : "text-white"} />
                        </button>

                        {/* Member Pills */}
                        {usersWhoLiked.length > 0 && (
                          <div className="absolute top-3 left-3 flex flex-wrap gap-1 max-w-[70%] z-20 pointer-events-none">
                            {usersWhoLiked.slice(0, 2).map((u, uIdx) => (
                              <span 
                                key={uIdx} 
                                className="bg-black/80 backdrop-blur-md text-white text-[8px] font-bold px-2 py-0.5 rounded-full border border-white/15 shadow-sm"
                              >
                                {u.role === 'Bride' ? '👰' : (u.role === 'Groom' ? '🤵' : '❤️')} {u.name}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-3.5 pointer-events-none">
                          <span className="text-[10px] text-zinc-300 font-light font-mono">#{index + 1}</span>
                          <span className="text-[10px] text-zinc-400 font-light flex items-center gap-1">
                            <ZoomIn size={12} /> View
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {displayedPhotos.length > archiveVisibleCount && (
                  <div className="text-center pt-6">
                    <button
                      onClick={() => setArchiveVisibleCount(prev => prev + 36)}
                      className="px-6 py-3 bg-zinc-900/90 hover:bg-[#b4975a] hover:text-zinc-950 text-white border border-zinc-750 rounded-full font-bold text-xs uppercase tracking-widest shadow-xl transition-all cursor-pointer flex items-center gap-2 mx-auto active:scale-95"
                    >
                      <span>Load More Photos ({displayedPhotos.length - archiveVisibleCount} remaining)</span>
                      <ChevronDown size={14} />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-20 border border-zinc-800 rounded-3xl text-zinc-500 font-light text-sm">
                No photos found under this filter.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Status Pill - Active for Bride & Groom */}
      {isCoupleSelectionMode && selectedPhotoIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-zinc-950/95 backdrop-blur-xl border border-zinc-750/90 rounded-full px-4 sm:px-6 py-2.5 sm:py-3 shadow-[0_15px_50px_rgba(0,0,0,0.9)] flex items-center gap-3 text-xs max-w-[92vw]">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-red-500/20 border border-red-500/40 flex items-center justify-center shrink-0">
              <Heart size={12} className="fill-red-500 text-red-500" />
            </div>
            <div className="text-zinc-200 text-xs font-medium flex items-center gap-1.5 font-mono">
              <strong className="text-white">{selectedPhotoIds.size} Selected</strong>
              <span className="text-zinc-600 hidden sm:inline">&bull;</span>
              <span className="text-pink-400 font-bold hidden sm:inline">👰 Bride: {bridePicks.length}</span>
              <span className="text-zinc-600 hidden sm:inline">&bull;</span>
              <span className="text-sky-400 font-bold hidden sm:inline">🤵 Groom: {groomPicks.length}</span>
            </div>
          </div>

          <button
            onClick={() => setActiveSectionView("archive")}
            className="px-3 py-1 bg-gradient-to-r from-[#b4975a] to-amber-500 hover:brightness-110 text-zinc-950 font-bold text-[10px] uppercase tracking-wider rounded-full shadow-md transition-all cursor-pointer shrink-0"
          >
            Lounge
          </button>

          {saveStatus === "saving" && (
            <span style={{ color: activeColor }} className="text-[10px] font-bold uppercase tracking-wider pl-2 border-l border-zinc-800 flex items-center gap-1 shrink-0">
              <RefreshCw size={11} className="animate-spin" /> Syncing...
            </span>
          )}
          {saveStatus === "saved" && (
            <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider pl-2 border-l border-zinc-800 flex items-center gap-1 shrink-0">
              <Check size={11} /> Saved
            </span>
          )}
          {saveStatus === "local" && (
            <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider pl-2 border-l border-zinc-800 flex items-center gap-1 shrink-0" title="Saved on server disk & browser (connect Supabase for permanent backup)">
              <Check size={11} /> Synced
            </span>
          )}
          {saveStatus === "error" && (
            <button
              type="button"
              onClick={() => syncSelectionsToBackend(selectedPhotoIds, selectionsDetail)}
              className="text-[10px] text-red-400 hover:text-red-300 font-bold uppercase tracking-wider pl-2 border-l border-zinc-800 flex items-center gap-1 shrink-0 cursor-pointer"
              title="Tap to retry saving your selections"
            >
              <RefreshCw size={11} /> Retry Save
            </button>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. FULLSCREEN SHOWCASE VIEWER */}
      {/* ========================================================= */}
      <AnimatePresence>
        {activePhoto && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/95 backdrop-blur-md z-50 flex flex-col justify-between"
          >
            {/* Top Bar */}
            <div className="p-3 sm:p-4 sm:px-8 flex justify-between items-center text-white z-30 w-full bg-gradient-to-b from-black/95 to-transparent border-b border-white/5">
              {/* ⊞ DEDICATED BACK TO STORY BUTTON */}
              <button 
                onClick={() => setActivePhoto(null)}
                className="px-4 py-2 sm:px-5 sm:py-2.5 bg-zinc-900/95 hover:bg-[#b4975a] hover:text-zinc-950 text-white border border-zinc-750/90 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-2xl group active:scale-95 shrink-0"
                title="Return to Story (Esc)"
              >
                <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
                <span>Back to Story</span>
              </button>

              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400 font-mono font-bold">
                  {displayedPhotos ? `${displayedPhotos.findIndex(p => p.id === activePhoto.id) + 1} / ${displayedPhotos.length}` : ""}
                </span>
                {getUsersForPhoto(activePhoto.id).length > 0 && isCoupleSelectionMode && (
                  <span className="text-[10px] bg-red-950/60 border border-red-800/50 text-red-300 px-2.5 py-0.5 rounded-full flex items-center gap-1 font-bold">
                    ❤️ {getUsersForPhoto(activePhoto.id).map(u => u.name).join(", ")}
                  </span>
                )}
              </div>
              
              <div className="flex items-center gap-2 sm:gap-3">
                {isCoupleSelectionMode ? (
                  <button
                    onClick={(e) => toggleHeartPhoto(activePhoto.id, e)}
                    className={`px-3.5 py-2 rounded-xl border transition-all flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                      isLikedByMe(activePhoto.id)
                        ? "bg-red-500 text-white border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.4)]"
                        : "bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 hover:text-red-400 border-zinc-800"
                    }`}
                  >
                    <Heart size={14} className={isLikedByMe(activePhoto.id) ? "fill-white" : ""} />
                    <span className="hidden sm:inline">
                      {isLikedByMe(activePhoto.id) ? "My Pick" : "Select Photo"}
                    </span>
                  </button>
                ) : (
                  <span className="text-[10px] bg-zinc-900 border border-zinc-800 text-zinc-400 px-3 py-1.5 rounded-xl font-mono">
                    ✨ Guest View
                  </span>
                )}

                {/* Download is Strictly Disabled for Guests */}
                {isCoupleSelectionMode && (
                  <a 
                    href={activePhoto.url} 
                    target="_blank" 
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    style={{ borderColor: activeColor }}
                    className="px-3.5 py-2 bg-zinc-900/80 hover:brightness-110 border rounded-xl text-zinc-300 hover:text-white transition-all flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    <Download size={14} /> <span className="hidden sm:inline">Download HD</span>
                  </a>
                )}
                
                <button 
                  onClick={() => setActivePhoto(null)}
                  className="p-2 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-400 hover:text-white transition-all cursor-pointer"
                  title="Close (Esc)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Main Showcase View with Touch Swiping */}
            <div 
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative flex-grow flex items-center justify-center p-2 sm:p-6 overflow-hidden select-none"
            >
              {/* Previous Photo Button */}
              <button 
                onClick={handlePrevPhoto}
                title="Previous Photo (Left Arrow)"
                className="absolute left-2 sm:left-6 z-30 w-11 h-11 sm:w-14 sm:h-14 bg-zinc-950/85 hover:bg-[#b4975a] hover:text-zinc-950 text-white border border-zinc-700/80 rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.8)] cursor-pointer transition-all flex items-center justify-center backdrop-blur-md group active:scale-90"
              >
                <ChevronLeft size={28} className="group-hover:-translate-x-0.5 transition-transform" />
              </button>

              <motion.img 
                key={activePhoto.id || activePhoto.url}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2 }}
                src={getOptimizedThumbnailUrl(activePhoto.url, 1600)} 
                decoding="async"
                referrerPolicy="no-referrer"
                fetchPriority="high"
                className="max-h-[75vh] sm:max-h-[80vh] max-w-[92vw] object-contain rounded-2xl border border-zinc-800/80 shadow-2xl select-none z-10"
                alt="Fullscreen Showcase"
                onError={(e) => {
                  if (activePhoto.url && e.target.src !== activePhoto.url) {
                    e.target.src = activePhoto.url;
                  }
                }}
              />

              {/* Next Photo Button */}
              <button 
                onClick={handleNextPhoto}
                title="Next Photo (Right Arrow)"
                className="absolute right-2 sm:right-6 z-30 w-11 h-11 sm:w-14 sm:h-14 bg-zinc-950/85 hover:bg-[#b4975a] hover:text-zinc-950 text-white border border-zinc-700/80 rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.8)] cursor-pointer transition-all flex items-center justify-center backdrop-blur-md group active:scale-90"
              >
                <ChevronRight size={28} className="group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>

            {/* Mobile Touch Navigation Quick Bar */}
            <div className="flex sm:hidden items-center justify-between w-full px-4 py-2 bg-zinc-950/95 border-t border-zinc-850 z-30">
              <button 
                onClick={handlePrevPhoto}
                className="flex items-center gap-1 px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-xl text-xs font-bold active:scale-95"
              >
                <ChevronLeft size={15} /> Prev
              </button>

              <span className="text-xs text-zinc-400 font-mono font-bold">
                {displayedPhotos ? `${displayedPhotos.findIndex(p => p.id === activePhoto.id) + 1} / ${displayedPhotos.length}` : ""}
              </span>

              <button 
                onClick={handleNextPhoto}
                className="flex items-center gap-1 px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white rounded-xl text-xs font-bold active:scale-95"
              >
                Next <ChevronRight size={15} />
              </button>
            </div>

            {/* Bottom Filmstrip Thumbnails (Windowed to 21 active frames to prevent mobile crash) */}
            <div className="p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/70 to-transparent border-t border-white/5 flex flex-col items-center gap-2 z-20">
              {(() => {
                const activeFilmIdx = Math.max(0, displayedPhotos.findIndex(p => p.id === activePhoto.id));
                const filmWindowSize = 21;
                const filmStart = Math.max(0, Math.min(activeFilmIdx - 10, Math.max(0, displayedPhotos.length - filmWindowSize)));
                const filmEnd = Math.min(displayedPhotos.length, filmStart + filmWindowSize);
                const windowedPhotos = displayedPhotos.slice(filmStart, filmEnd);

                return (
                  <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-4 no-scrollbar">
                    {windowedPhotos.map((p, offsetIdx) => {
                      const originalIdx = filmStart + offsetIdx;
                      const pLiked = selectedPhotoIds.has(p.id);
                      return (
                        <button
                          key={p.id || originalIdx}
                          onClick={() => setActivePhoto(p)}
                          className={`relative shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                            p.id === activePhoto.id
                              ? "border-[#b4975a] scale-110 ring-2 ring-[#b4975a]/50 opacity-100"
                              : "border-zinc-800 opacity-50 hover:opacity-100"
                          }`}
                        >
                          <img 
                            src={getOptimizedThumbnailUrl(p.url, 160)} 
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            alt={`Thumb ${originalIdx + 1}`} 
                            className="w-full h-full object-cover" 
                            onError={(e) => {
                              if (p.url && e.target.src !== p.url) {
                                e.target.src = p.url;
                              }
                            }}
                          />
                          {pLiked && (
                            <div className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-red-500 ring-1 ring-white" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}
              <span className="text-[10px] text-zinc-500 font-light">
                Use Left / Right arrow keys or tap thumbnails. Click <strong>Back to Story</strong> to return.
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* 4. FULLSCREEN AMBIENT CINEMA SLIDESHOW PLAYER */}
      {/* ========================================================= */}
      <AnimatePresence>
        {isSlideshowActive && allPhotos.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black z-50 flex flex-col justify-between select-none"
          >
            {/* Top Bar */}
            <div className="p-4 sm:px-8 flex justify-between items-center text-white z-20 bg-gradient-to-b from-black/90 to-transparent">
              <div className="flex items-center gap-3">
                <span style={{ color: activeColor }} className="text-xs font-bold uppercase tracking-widest font-mono flex items-center gap-2">
                  <Film size={14} /> Cinema Slideshow
                </span>
                <span className="text-xs text-zinc-500 font-mono">
                  {slideshowIndex + 1} / {allPhotos.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsSlideshowPlaying(!isSlideshowPlaying)}
                  className="p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-750 text-white transition-all cursor-pointer"
                  title={isSlideshowPlaying ? "Pause" : "Play"}
                >
                  {isSlideshowPlaying ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <button
                  onClick={() => setIsSlideshowActive(false)}
                  className="p-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-750 text-white transition-all cursor-pointer"
                  title="Exit Slideshow"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Center Slide Image with Ambient Fade */}
            <div className="relative flex-grow flex items-center justify-center p-4 overflow-hidden">
              <motion.img
                key={slideshowIndex}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.2, ease: "easeInOut" }}
                src={allPhotos[slideshowIndex]?.url}
                referrerPolicy="no-referrer"
                alt={`Slide ${slideshowIndex + 1}`}
                className="max-h-[82vh] max-w-[94vw] object-contain rounded-2xl shadow-[0_20px_80px_rgba(0,0,0,0.9)]"
              />
            </div>

            {/* Bottom Progress & Prev/Next */}
            <div className="p-4 sm:px-8 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-between z-20">
              <button
                onClick={() => setSlideshowIndex(prev => (prev - 1 + allPhotos.length) % allPhotos.length)}
                className="p-3 rounded-full bg-zinc-900/80 hover:bg-[#b4975a] hover:text-zinc-950 text-white border border-zinc-800 transition-all cursor-pointer"
                title="Previous Slide"
              >
                <ChevronLeft size={20} />
              </button>
              
              <div className="w-64 max-w-[50vw] bg-zinc-900 rounded-full h-1.5 overflow-hidden border border-zinc-800">
                <div 
                  className="bg-[#b4975a] h-full transition-all duration-300"
                  style={{ width: `${((slideshowIndex + 1) / allPhotos.length) * 100}%` }}
                />
              </div>

              <button
                onClick={() => setSlideshowIndex(prev => (prev + 1) % allPhotos.length)}
                className="p-3 rounded-full bg-zinc-900/80 hover:bg-[#b4975a] hover:text-zinc-950 text-white border border-zinc-800 transition-all cursor-pointer"
                title="Next Slide"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================= */}
      {/* 5. DEDICATED 2-LINK INVITE & SHARE MODAL                  */}
      {/* ========================================================= */}
      <AnimatePresence>
        {isShareModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setIsShareModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-zinc-950 border border-zinc-800 max-w-lg w-full rounded-[32px] p-6 sm:p-8 space-y-6 text-zinc-300 relative shadow-2xl overflow-y-auto max-h-[90vh] text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setIsShareModalOpen(false)}
                className="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/5 hover:bg-white text-white hover:text-black border border-white/5 flex items-center justify-center transition-all cursor-pointer z-10"
              >
                <X size={15} />
              </button>

              <div className="space-y-1 border-b border-zinc-850 pb-4">
                <span className="text-[#b4975a] font-bold text-[9px] tracking-[0.25em] uppercase flex items-center gap-1.5 font-mono">
                  <Share2 size={12} /> Invite Links Studio
                </span>
                <h3 style={{ fontFamily: "'Cormorant Garamond', serif" }} className="text-2xl sm:text-3xl text-white font-light">
                  Share <span className="italic font-serif text-[#b4975a]">{gallery?.name || meta?.name || "Wedding Gallery"}</span>
                </h3>
                <p className="text-zinc-400 text-xs font-light">
                  Use 2 separate dedicated links to deliver the exact experience for guests vs the couple.
                </p>
              </div>

              {(() => {
                const origin = typeof window !== "undefined" ? window.location.origin : "";
                const galId = gallery?.id || id || "";
                const guestLink = `${origin}/gallery/${galId}?view=guest`;
                const selectionLink = `${origin}/gallery/${galId}?view=selection`;
                const gCode = meta?.guestCode || meta?.accessCode || gallery?.guestCode || gallery?.accessCode || "Guest Code";
                const sCode = meta?.selectionCode || gallery?.selectionCode || `SELECT-${gCode}`;
                const title = gallery?.name || meta?.name || "Wedding";

                return (
                  <div className="space-y-4">
                    {/* Link 1: Guest AI Story Link */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-950/30 to-zinc-900 border border-amber-500/30 space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div className="space-y-0.5">
                          <span className="text-amber-400 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1">
                            <Sparkles size={11} /> 1. Guest Experience Link (AI Story)
                          </span>
                          <p className="text-[11px] text-zinc-300 font-light">
                            Opens the 3-Tier AI story (Top 25 Portraits &bull; Rituals &bull; Full Story). Selection hearts are hidden.
                          </p>
                        </div>
                        <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold shrink-0">
                          Passcode: {gCode}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input 
                          type="text" 
                          readOnly 
                          value={guestLink} 
                          className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-[10px] text-zinc-300 font-mono select-all focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(guestLink);
                            alert("✨ Guest AI Story Link copied to clipboard!");
                          }}
                          className="px-3 py-2 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-md shrink-0"
                        >
                          <Copy size={12} /> Copy
                        </button>
                        <a
                          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`✨ Experience the cinematic wedding story of *${title}* with AI Vision Curation:\n${guestLink}\n\n🔑 Passcode: *${gCode}*`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center transition-all cursor-pointer shadow-md shrink-0"
                          title="Share on WhatsApp"
                        >
                          <Share2 size={13} />
                        </a>
                      </div>
                    </div>

                    {/* Link 2: Couple Album Selection Link */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-pink-950/30 to-zinc-900 border border-pink-500/30 space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div className="space-y-0.5">
                          <span className="text-pink-400 font-bold text-[10px] uppercase tracking-wider flex items-center gap-1">
                            <Heart size={11} className="fill-current" /> 2. Couple Selection Link (Album Pick)
                          </span>
                          <p className="text-[11px] text-zinc-300 font-light">
                            Opens the Bride &amp; Groom Selection Lounge with heart pick tools and live counters.
                          </p>
                        </div>
                        <span className="bg-pink-500/20 text-pink-300 border border-pink-500/30 px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold shrink-0">
                          Passcode: {sCode}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input 
                          type="text" 
                          readOnly 
                          value={selectionLink} 
                          className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-[10px] text-zinc-300 font-mono select-all focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(selectionLink);
                            alert("💍 Couple Album Selection Link copied to clipboard!");
                          }}
                          className="px-3 py-2 bg-pink-600 hover:bg-pink-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-md shrink-0"
                        >
                          <Copy size={12} /> Copy
                        </button>
                        <a
                          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`💍 Dear *${title}*, please pick your favorite photos for the wedding album here:\n${selectionLink}\n\n🔑 Selection Passcode: *${sCode}*`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center transition-all cursor-pointer shadow-md shrink-0"
                          title="Share on WhatsApp"
                        >
                          <Share2 size={13} />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ClientGallery;
