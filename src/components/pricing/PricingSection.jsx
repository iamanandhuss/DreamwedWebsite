import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Gift, Sparkles, Heart, Tag, Camera, Plane, Lock, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../ui/Button";
import { trackViewContent, trackLead, trackContact } from "../../utils/metaPixel";

const weddingPlans = [
  {
    shareId: "pkgWeddingBasicCard",
    title: "Wedding Photography",
    price: "₹44,999",
    tag: "+ FREE SAVE THE DATE (PHOTO ONLY)",
    modalTag: "Essential",
    subtitle: "ESSENTIAL SINGLE-SIDE",
    preweddingOffer: "FREE SAVE THE DATE PHOTOGRAPHY ONLY (NO VIDEO — WORTH ₹12,000)",
    desc: "Our highly sought-after single-side coverage package. Includes Free Save the Date Photography Only (no video), wedding & reception coverage, and heirloom deliverables.",
    setup: "1 Photographer + 1 Videographer",
    images: ["/uploaded_bride_39k_1.jpg", "/uploaded_bride_39k_2.jpg", "/uploaded_bride_39k_3.jpg", "/uploaded_bride_39k_4.jpg"],
    imagePositions: ["center 30%", "center 35%", "center 28%", "center 28%"],
    features: [
      "Save the Date Photography Only (No Video) — FREE",
      "Wedding Reception Photography",
      "Wedding Reception Videography",
      "Wedding Day Photography",
      "Wedding Day Videography",
      "One 70 Pages Premium Album",
      "Highlights Video",
      "Full HD Wedding Video",
      "Wedding Reel",
      "1 Photographer Setup",
      "1 Videographer Setup",
      "1 Calendar",
      "1 Pen Drive",
      "2 Wall Frames",
      "Edited Photos & High-speed Pendrive"
    ]
  },
  {
    shareId: "pkgWeddingPreCard",
    title: "Wedding Photo & Pre-Wedding",
    price: "₹54,999",
    tag: "+ FREE PRE-WEDDING PHOTO & VIDEO (LIMITED TIME)",
    modalTag: "Premium",
    subtitle: "PRE-WEDDING & PHOTO",
    preweddingOffer: "FREE PRE-WEDDING PHOTO & VIDEO (WORTH ₹15,000)",
    desc: "Perfect for capturing your beautiful pre-wedding love story and the complete wedding day celebrations. Includes comprehensive coverage and professional deliverables.",
    setup: "1 Photographer + 1 Videographer",
    images: ["/prewedding_54k_1.jpg", "/prewedding_54k_2.jpg", "/prewedding_54k_3.jpg", "/prewedding_54k_4.jpg"],
    imagePositions: ["center 30%", "center 22%", "center 32%", "center 32%"],
    features: [
      "Pre-Wedding Photo + Video (Save The Date)",
      "Wedding Reception Photography",
      "Wedding Reception Videography",
      "Wedding Day Photography",
      "Wedding Day Videography",
      "One 80 Pages Premium Album",
      "80 Pages Mini Album",
      "Highlights Video",
      "Full HD Wedding Video",
      "Wedding Reel",
      "1 Photographer Setup",
      "1 Videographer Setup",
      "1 Calendar",
      "1 Pen Drive",
      "2 Wall Frames",
      "Edited Photos & High-speed Pendrive"
    ]
  },
  {
    shareId: "pkgPremiumCandidCard",
    title: "Premium Candid Package",
    price: "₹84,999",
    tag: "Single-Side Wedding + Pre-Wedding + Drone",
    modalTag: "Premium Wedding",
    subtitle: "COMPLETE SINGLE-SIDE & DRONE",
    preweddingOffer: "FREE DRONE AERIAL COVERAGE + 80 PAGES ALBUM",
    desc: "Our comprehensive single-side coverage package. Designed for couples seeking complete pre-wedding story, wedding day, and reception coverage with aerial drone views and a premium handcrafted 80-page album.",
    setup: "Candid & Traditional Team + Drone + Pre-Wedding",
    images: [
      "/premium_candid_79k_1.jpg",
      "/premium_candid_79k_2.jpg",
      "/premium_candid_79k_3.jpg",
      "/premium_candid_79k_4.jpg",
      "/premium_candid_79k_5.jpg"
    ],
    imagePositions: ["center 25%", "center 22%", "center 22%", "center 22%", "center 25%"],
    isSpecial: true,
    features: [
      "Pre-Wedding Photography & Videography (Save the Date)",
      "Wedding Day Candid & Traditional Photography",
      "Wedding Day Candid & Traditional Videography",
      "Reception Coverage Traditional Photography & Videography",
      "Helicam (Drone) Aerial Coverage",
      "One 80-Pages Premium layflat Album",
      "Highlights Video Film",
      "Full HD Wedding Video Film",
      "Engagement & Wedding Reels",
      "1 Customized Photo Calendar",
      "1 High-Speed USB Pen Drive",
      "2 Premium Wall Frames",
      "Edited Photos & High-speed Pendrive"
    ]
  },
  {
    shareId: "pkgLuxuryCard",
    title: "Bride & Groom Luxury Package",
    packName: "BRIDE & GROOM PACK 01",
    price: "₹1,10,000",
    tag: "+ LIMITED TIME OFFER",
    modalTag: "Signature Luxury",
    subtitle: "4-CAMERA DUAL-SIDE LUXURY COVERAGE",
    quoteMalayalam: "“ ചില നിമിഷങ്ങൾ എന്നും ഓർമ്മയിൽ സൂക്ഷിക്കാൻ ഉള്ളതാണ് ”",
    specialBanner: "Free Premium Pre-Wedding Photography & Video | Free Candid Wedding Photography & Videography | 2 × 100-Pages Premium Albums | Reels | Edited Photos For Social Media",
    albumHighlight: "📖 2 × 100-Pages Albums",
    weCover: [
      "4 Camera Wedding Coverage (Full Dual Side Coverage)",
      "Free Pre-Wedding (Photo + Video)",
      "Bride Reception (Photo + Video)",
      "Groom Reception (Photo + Video)",
      "Wedding (Photo + Video)",
      "Candid Wedding (Photo + Video)",
      "Helicam (Drone) Aerial Coverage"
    ],
    whatBothGet: [
      "Pre-Wedding Photography",
      "Pre-Wedding Videography",
      "Wedding Reception Photography",
      "Wedding Reception Videography",
      "Wedding Photography",
      "Wedding Videography",
      "Wedding Candid Photography",
      "Wedding Candid Videography",
      "One 100-Pages Premium Album with Candid Photos (2 Albums Total: 1 for Bride & 1 for Groom)",
      "One 100-Pages Mini Album (2 Mini Albums Total: 1 for Bride & 1 for Groom)",
      "Highlights Video",
      "Full HD Wedding Video with Candid",
      "Instagram Reel",
      "Wall Frame 2 (4 Total: 2 for Bride & 2 for Groom)",
      "Pendrive (2 Total: 1 for Bride & 1 for Groom)",
      "Calender (2 Total: 1 for Bride & 1 for Groom)"
    ],
    albumSpecs: [
      "100 Pages Premium Layflat",
      "Album Bag Included",
      "Glossy / Matte Finish",
      "Candid Photos Included"
    ],
    preweddingOffer: "FREE PRE-WEDDING VIDEO + DRONE + 2 × 100-PAGES ALBUMS & BOXES",
    desc: "Our ultimate dual-side wedding collection. Features comprehensive 4-camera coverage, drone photography, 2 handcrafted 100-page albums with album bags & custom boxes (one for bride and one for groom), 2 mini albums, 4 wall frames, 2 calendars, and 2 pendrives.",
    setup: "2 Photographers + 2 Videographers + Drone + 2 Custom Album Boxes",
    images: ["/luxury_110k_1.jpg", "/luxury_110k_2.jpg", "/luxury_110k_3.jpg", "/luxury_110k_4.jpg"],
    imagePositions: ["center 70%", "center 28%", "center 28%", "center 28%"],
    features: [
      "Free Pre-Wedding Photography & Cinematic Video Shoot",
      "Bride Reception (Photo + Video)",
      "Groom Reception (Photo + Video)",
      "Wedding Ceremony (Photo + Video)",
      "Candid Wedding Photography & Videography",
      "4-Camera Wedding Coverage (Full Dual Side)",
      "Helicam (Drone) Aerial Coverage",
      "2 100-Pages Premium Albums with Album Bags & Boxes (1 for Bride & 1 for Groom)",
      "2 100-Pages Mini Albums (1 for Bride & 1 for Groom)",
      "Full HD Wedding Video with Candid",
      "Cinematic Highlights Film & Instagram Reels",
      "4 Wall Frames (2 for Bride & 2 for Groom)",
      "2 High-Speed USB Pen Drives (1 for Bride & 1 for Groom)",
      "2 Customized Photo Calendars (1 for Bride & 1 for Groom)",
      "Glossy / Matte Album Finish with Candid Photos Included",
      "Edited Photos & High-speed Pendrive Backup"
    ]
  }
];

const weddingStandalonePlans = [
  {
    shareId: "pkgWeddingStandaloneDay",
    title: "Standalone Wedding Day",
    price: "₹44,999",
    tag: "Wedding Day Only",
    modalTag: "Standalone",
    subtitle: "8-HOUR WEDDING DAY ONLY",
    preweddingOffer: "FREE COMPLIMENTARY DESKTOP CALENDAR",
    desc: "Dedicated professional photography & videography team for your wedding ceremony day coverage.",
    setup: "1 Photographer + 1 Videographer Team",
    images: ["/uploaded_couple_blackwhite.jpg"],
    features: [
      "Professional Photo & Video Team",
      "Up to 8 Hours Event Coverage",
      "Premium 70-Page Layflat Album",
      "Full HD Video Film + Reels",
      "Edited Photos & High-speed Pendrive"
    ]
  },
  {
    shareId: "pkgWeddingStandaloneReception",
    title: "Standalone Reception",
    price: "₹19,999",
    tag: "Reception Only",
    modalTag: "Standalone",
    subtitle: "5-HOUR RECEPTION DAY ONLY",
    preweddingOffer: "FREE COMPLIMENTARY DESKTOP CALENDAR",
    desc: "Sleek professional photo & video coverage optimized for your grand reception event.",
    setup: "1 Photographer + 1 Videographer Team",
    images: ["/kochi_couple.jpg"],
    features: [
      "Professional Photo & Video Team",
      "Up to 5 Hours Reception Coverage",
      "Premium 50-Page Layflat Album",
      "Full HD Video Film + Highlights",
      "Edited Photos & High-speed Pendrive"
    ]
  }
];

const engagementPlans = [
  {
    shareId: "pkgEngagementBasicCard",
    title: "Engagement Photography",
    price: "₹12,000",
    tag: "Photo Only",
    modalTag: "Essential Engagement",
    subtitle: "ESSENTIAL SINGLE-SIDE",
    preweddingOffer: "",
    desc: "Dedicated traditional photographer coverage for your engagement ceremony.",
    setup: "1 Traditional Photographer",
    images: ["/uploaded_bride_yellow.jpg"],
    features: [
      "Traditional Photographer (No Candid)",
      "4 Hours Coverage",
      "Photos in Google Drive"
    ]
  },
  {
    shareId: "pkgEngagementPreCard",
    title: "Bride or Groom Engagement Package",
    price: "₹28,999",
    tag: "Single-Side Photo + Video + Album",
    modalTag: "Standard Engagement",
    subtitle: "COMPLETE SINGLE-SIDE COVERAGE",
    preweddingOffer: "FREE TABLETOP CALENDAR + 2 WALL FRAMES",
    desc: "Our complete single-side engagement package including cinematic video, premium layflat album, and creative reels.",
    setup: "1 Photographer + 1 Videographer",
    images: ["/couple_fun_glasses.jpg"],
    features: [
      "1 Photographer + 1 Videographer",
      "4 Hours Full Event Coverage",
      "Edited High-Res Photos",
      "Premium Layflat Panoramic Album (50 Pages)",
      "Cinematic Engagement Reel",
      "Engagement Full HD Video",
      "1 Tabletop Calendar",
      "2 Premium Photo Frames",
      "1 USB Pen Drive"
    ]
  },];

const haldiPlans = [
  {
    shareId: "pkgHaldiBasicCard",
    title: "Haldi Photography (Only)",
    price: "₹10,000",
    tag: "Photo Only",
    modalTag: "Essential Haldi",
    subtitle: "ESSENTIAL HALDI COVERAGE",
    preweddingOffer: "FREE HIGH-RES DIGITAL ACCESS",
    desc: "Dedicated single photographer capturing the vibrant colors and joy of your Haldi ceremony.",
    setup: "1 Photographer",
    images: ["/athulraj.jpg"],
    features: [
      "Dedicated Candid & Traditional Photographer",
      "4 Hours Coverage",
      "Edited High-Res Photos"
    ]
  },
  {
    shareId: "pkgHaldiAlbumCard",
    title: "Haldi Photography with Album",
    price: "₹15,000",
    tag: "Photo + Album",
    modalTag: "Standard Haldi",
    subtitle: "HALDI WITH HEIRLOOM",
    preweddingOffer: "FREE COMPLIMENTARY WALL FRAME",
    desc: "Premium Haldi photography including a beautifully printed customized layflat panoramic album.",
    setup: "1 Photographer + Premium Album",
    images: ["/anandha_lekshmi.jpg"],
    features: [
      "Dedicated Candid & Traditional Photographer",
      "4 Hours Coverage",
      "Edited High-Res Photos",
      "Custom Layflat Panoramic Album (30 Pages)"
    ]
  },
  {
    shareId: "pkgHaldiPhotoVideoCard",
    title: "Haldi Photo & Videography",
    price: "₹28,000",
    tag: "Complete Coverage",
    modalTag: "Premium Haldi",
    subtitle: "HALDI PHOTO + VIDEO",
    preweddingOffer: "FREE HALDI TEASER HIGHLIGHT REEL",
    desc: "Full-spectrum cinematic and traditional coverage of your Haldi celebrations.",
    setup: "1 Photographer + 1 Videographer",
    images: ["/kochi_couple.jpg"],
    features: [
      "1 Photographer + 1 Videographer",
      "4 Hours Full Haldi Coverage",
      "Edited High-Res Photos",
      "Cinematic Haldi Highlight Reel",
      "Full HD Event Video Film"
    ]
  }
];

const addOnPlans = [
  {
    shareId: "addonLedWall",
    title: "LED Wall Setup",
    price: "₹14,999",
    tag: "Receptions & Events",
    desc: "Massive high-definition modular LED screen setup for receptions, displaying live feeds and cinematic videos for your guests.",
    details: "Single 8x10ft high-density LED screen with live mixer setup."
  },
  {
    shareId: "addonLiveStream",
    title: "Live Streaming Service",
    price: "₹12,000",
    tag: "Global Broadcast",
    desc: "Multi-camera YouTube live streaming of your wedding ceremony in full HD, allowing remote family and friends to join in real-time.",
    details: "High-stability broadcast link with overlay graphics."
  },
  {
    shareId: "addonDrone",
    title: "Aerial Drone (Helicam) Coverage",
    price: "₹8,000",
    tag: "Cinematic Drone",
    desc: "Stunning 4K aerial drone coverage of your venue, entrance, and outdoor shoots for breathtaking grand perspectives.",
    details: "Licensed operator, full day event coverage."
  },
  {
    shareId: "addonPreWedding",
    title: "Cinematic Pre-Wedding Shoot",
    price: "₹9,999",
    tag: "Save The Date",
    desc: "A romantic cinematic pre-wedding photo and video session at your choice of location, including edited teaser film.",
    details: "Full day shoot, cinematic output."
  }
];

const cardVariants = {
  hidden: { opacity: 0.85, y: 15 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { 
      delay: i * 0.1, 
      duration: 0.6, 
      ease: [0.22, 1, 0.36, 1] 
    },
  }),
};

const PricingSection = () => {
  const getRegularPrice = (priceStr) => {
    if (!priceStr) return "";
    const num = parseInt(priceStr.replace(/[^0-9]/g, ""));
    if (isNaN(num)) return "₹0";
    if (num === 39999 || num === 44999) return "₹59,999";
    if (num === 54999) return "₹79,999";
    if (num === 69999) return "₹99,999";
    if (num === 110000) return "₹1,65,000";
    if (num === 19999) return "₹29,999";
    if (num === 28999) return "₹45,000";
    if (num === 79999 || num === 84999) return "₹1,20,000";
    if (num === 10000) return "₹15,000";
    if (num === 15000) return "₹25,000";
    if (num === 28000) return "₹45,000";
    const calculated = Math.round((num * 1.5) / 5000) * 5000;
    return `₹${calculated.toLocaleString("en-IN")}`;
  };

  const getOfferTag = (offerStr) => {
    if (!offerStr) return "";
    const upper = offerStr.toUpperCase();
    if (upper.includes("SAVE THE DATE") && upper.includes("ONLY")) return "Free Save the Date (Photo Only)";
    if (upper.includes("PRE-WEDDING PHOTO & VIDEO") || upper.includes("PRE-WEDDING VIDEO")) return "Free Pre-Wedding (Photo + Video)";
    if (upper.includes("PRE-WEDDING")) return "Free Pre-Wedding";
    if (upper.includes("TABLETOP CALENDAR") || upper.includes("PHOTO CALENDAR") || upper.includes("WALL FRAME")) {
      return "🎁 Free Calendar & Frames";
    }
    if (upper.includes("DESKTOP CALENDAR")) return "🎁 Free Calendar";
    if (upper.includes("COMPLIMENTARY WALL FRAME")) return "🎁 Free Wall Frame";
    if (upper.includes("DRONE AERIAL")) return "🎁 Free Drone & 80pg Album";
    if (upper.includes("FREE DRONE + PREMIUM")) return "🎁 Free Drone & Album Box";
    if (upper.includes("DIGITAL ALBUM ACCESS")) return "🎁 Free Album Access";
    if (upper.includes("DIGITAL ACCESS")) return "🎁 Free Digital Access";
    if (upper.includes("HALDI TEASER")) return "🎁 Free Teaser Reel";
    
    // Fallback titlecase formatting
    const raw = offerStr.split("(")[0].trim().replace(/^FREE\s+/i, "");
    return "🎁 Free " + raw.toLowerCase().replace(/(^\w|\s\w)/g, m => m.toUpperCase());
  };

  const [activePlan, setActivePlan] = useState(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [likedPlans, setLikedPlans] = useState({});
  const [timeLeft, setTimeLeft] = useState({ hours: 2, minutes: 14, seconds: 56 });
  const [cardSlideIndexes, setCardSlideIndexes] = useState({});
  const [copiedPlanId, setCopiedPlanId] = useState(null);

  useEffect(() => {
    const allPlans = [...weddingPlans, ...weddingStandalonePlans, ...engagementPlans, ...haldiPlans];
    const interval = setInterval(() => {
      setCardSlideIndexes((prev) => {
        const next = { ...prev };
        allPlans.forEach((plan) => {
          if (plan.images && plan.images.length > 1) {
            next[plan.shareId] = ((prev[plan.shareId] || 0) + 1) % plan.images.length;
          }
        });
        return next;
      });
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        } else {
          return { hours: 2, minutes: 14, seconds: 56 };
        }
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleLike = (e, planId) => {
    e.stopPropagation();
    setLikedPlans((prev) => ({ ...prev, [planId]: !prev[planId] }));
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setActivePlan(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (activePlan === null) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => prev + 1);
    }, 4500);
    return () => clearInterval(interval);
  }, [activePlan]);

  const handleShare = (e, plan) => {
    e.stopPropagation();
    trackContact({ name: plan?.title, value: plan?.price, source: "package_whatsapp_share" });
    const shareUrl = `${window.location.origin}/packages?pkg=${plan.shareId}`;
    const featuresList = plan.features ? plan.features.map(f => `• ${f}`).join('\n') : "";
    const offerText = plan.preweddingOffer || plan.tag || "";
    const message = `*DREAMWED STORIES — Premium Package*\n\n` +
                    `*${plan.title}*${plan.subtitle ? ` (${plan.subtitle})` : ''}\n` +
                    `*Price:* ${plan.price} Net\n` +
                    (plan.setup ? `*Setup:* ${plan.setup}\n\n` : `\n`) +
                    (offerText ? `*EXCLUSIVE OFFER:*\n+ ${offerText}\n\n` : '') +
                    (featuresList ? `*All Inclusions (${plan.features.length} Items):*\n${featuresList}\n\n` : '') +
                    `Explore details, custom add-ons & our wedding portfolio:\n` +
                    `${shareUrl}`;

    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
  };

  const copyShareLink = (e, plan) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/packages?pkg=${plan.shareId}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedPlanId(plan.shareId);
      setTimeout(() => setCopiedPlanId(null), 2000);
    });
  };

  const getWhatsAppBookingUrl = (plan) => {
    if (!plan) return "https://wa.me/919995412955";
    const origin = typeof window !== "undefined" && window.location ? window.location.origin : "https://dreamwedstories.co.in";
    const shareUrl = `${origin}/packages?pkg=${plan.shareId || ""}`;
    const message = `Hello Dreamwed Stories!\n\n` +
                    `I would like to book the following package:\n` +
                    `*${plan.title}*\n` +
                    `*Price:* ${plan.price} Net\n` +
                    (plan.subtitle ? `*Coverage:* ${plan.subtitle}\n` : '') +
                    (plan.preweddingOffer ? `*Special Offer:* ${plan.preweddingOffer}\n` : '') +
                    `*Package Link:* ${shareUrl}\n\n` +
                    `Please check availability for my wedding date and let me know the booking steps!`;
    return `https://wa.me/919995412955?text=${encodeURIComponent(message)}`;
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pkgParam = params.get("pkg");
    if (pkgParam !== null) {
      const allPlans = [...weddingPlans, ...weddingStandalonePlans, ...engagementPlans, ...haldiPlans];
      const matchedPlan = allPlans.find(p => p.shareId === pkgParam);
      if (matchedPlan) {
        setActivePlan(matchedPlan);
        setTimeout(() => {
          const element = document.getElementById("pricing-grid-container");
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }, 300);
      }
    }
  }, []);

  const renderCard = (plan, isGridOfFour = false) => {
    const isSpecial   = plan.isSpecial || false;
    const offerNum    = plan.price ? parseInt(plan.price.replace(/[^\d]/g, "")) : 0;
    const regularStr  = getRegularPrice(plan.price);
    const regularNum  = regularStr ? parseInt(regularStr.replace(/[^\d]/g, "")) : 0;
    const savedAmount = regularNum - offerNum;
    const savePercent =
      plan.shareId === "pkgWeddingBasicCard"  ? "25%" :
      plan.shareId === "pkgWeddingPreCard"    ? "27%" :
      plan.shareId === "pkgPremiumCandidCard" ? "29%" :
      plan.shareId === "pkgLuxuryCard"        ? "15%" : null;

    const allFeatures = plan.features || [];
    const chipFeatures = (plan.preweddingOffer && allFeatures[0] && allFeatures[0].toLowerCase().includes("save the date") && allFeatures[0].toLowerCase().includes("only"))
      ? allFeatures.slice(1, 5)
      : allFeatures.slice(0, 4);
    const extraCount  = Math.max(0, allFeatures.length - chipFeatures.length);
    const openModal   = () => {
      setActivePlan(plan);
      setCurrentSlide(0);
      trackViewContent({ name: plan.title, value: plan.price, contentId: plan.shareId });
    };
    const currentImgIndex = cardSlideIndexes[plan.shareId] || 0;

    return (
      <motion.div
        key={plan.shareId}
        variants={cardVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        onClick={openModal}
        className={`group relative rounded-[24px] overflow-hidden flex flex-col cursor-pointer select-none
          shadow-2xl hover:shadow-[0_30px_70px_rgba(0,0,0,0.6)]
          transition-all duration-500 hover:scale-[1.02]
          ${isSpecial ? "border border-[#C8B28B]/60" : "border border-white/[0.07]"}
          ${isGridOfFour ? "w-full" : ""}`}
        style={{ background: "#191917", outline: "none", WebkitTapHighlightColor: "transparent" }}
      >
        {/* ── PHOTO — title + price overlaid at bottom like mockup ── */}
        <div className="relative w-full overflow-hidden" style={{ paddingBottom: "68%" }}>
          {plan.images.length > 1 && (
            <img
              src={plan.images[(currentImgIndex - 1 + plan.images.length) % plan.images.length]}
              alt=""
              style={{ objectPosition: (plan.imagePositions && plan.imagePositions[(currentImgIndex - 1 + plan.images.length) % plan.images.length]) || plan.imagePosition || "center 30%" }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <motion.img
            key={`${plan.shareId}-${currentImgIndex}`}
            src={plan.images[currentImgIndex]}
            alt={plan.title}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            style={{ objectPosition: (plan.imagePositions && plan.imagePositions[currentImgIndex]) || plan.imagePosition || "center 30%" }}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />

          {/* Gradient only at bottom for text readability */}
          <div className="absolute inset-0"
            style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.18) 0%, transparent 35%, rgba(0,0,0,0.72) 75%, rgba(0,0,0,0.88) 100%)" }}
          />

          {/* Tag pill — top left */}
          {isSpecial ? (
            <div className="absolute top-3 left-3 z-10 px-3 py-1 rounded-full text-[8px] font-extrabold tracking-widest uppercase bg-[#C8B28B] text-black shadow-lg">
              ⭐ Best Deal
            </div>
          ) : plan.tag ? (
            <div className="absolute top-3 left-3 z-10 px-3 py-1 rounded-full text-[8px] font-bold tracking-widest uppercase backdrop-blur-sm text-white"
              style={{ background: "rgba(0,0,0,0.5)", border: "1px solid rgba(255,255,255,0.18)" }}>
              {plan.tag}
            </div>
          ) : null}

          {/* Heart — white circle, top right, like mockup bookmark */}
          <button
            onClick={(e) => { e.stopPropagation(); toggleLike(e, plan.shareId); }}
            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-90 cursor-pointer shadow-md"
            style={{ background: "rgba(255,255,255,0.88)", outline: "none", WebkitTapHighlightColor: "transparent" }}
          >
            <Heart size={15} className={likedPlans[plan.shareId] ? "fill-red-500 stroke-red-500" : "stroke-[#1a1a1a]"} />
          </button>

          {/* Click hint */}
          <div className="absolute top-[40%] left-0 right-0 flex justify-center z-10 pointer-events-none">
            <span className="bg-black/50 backdrop-blur-sm text-white/90 text-[8px] font-extrabold tracking-widest uppercase px-3.5 py-1.5 rounded-full border border-white/10 animate-pulse group-hover:text-[#C8B28B] group-hover:border-[#C8B28B]/40 transition-all">
              ✨ Click / Tap to Open Card
            </span>
          </div>

          {/* Title + Price overlaid at bottom of photo */}
          <div className="absolute bottom-0 left-0 right-0 px-4 pb-4 z-10 flex justify-between items-end">
            <div>
              <h3 className="text-white text-[1.25rem] font-bold leading-[1.2] tracking-tight mb-1 drop-shadow-lg">
                {plan.title}
              </h3>
              <p className="text-[#f0e6d3] text-[1.05rem] font-extrabold leading-none tracking-tight drop-shadow-lg">
                {plan.price}
              </p>
            </div>
            <span className="bg-black/60 backdrop-blur-sm text-[#C8B28B] text-[8px] font-extrabold tracking-widest uppercase px-2.5 py-1 rounded-full border border-[#C8B28B]/20 animate-pulse mb-1 shrink-0 select-none">
              ✨ Open for Photos & Details
            </span>
          </div>
        </div>

        {/* ── CONTENT PANEL ── */}
        <div
          className="flex flex-col flex-1 px-4 pt-4 pb-4 gap-3 text-[#191917]"
          style={{ background: "#F7F5F0" }}
        >
          {/* Feature pill chips — like mockup */}
          {chipFeatures.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {/* First chip with star rating feel */}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[8.5px] font-semibold"
                style={{ background: "rgba(0,0,0,0.05)", border: "1px solid rgba(0,0,0,0.08)", color: "#A99268" }}>
                ⭐ {plan.subtitle || "Top Rated"}
              </span>
              {plan.preweddingOffer && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[8.5px] font-semibold"
                  style={{ background: "rgba(169,146,104,0.15)", border: "1px solid rgba(169,146,104,0.35)", color: "#A99268" }}>
                  {getOfferTag(plan.preweddingOffer)}
                </span>
              )}
              {plan.albumHighlight && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[8.5px] font-bold"
                  style={{ background: "rgba(139,34,44,0.08)", border: "1px solid rgba(139,34,44,0.25)", color: "#8B222C" }}>
                  {plan.albumHighlight}
                </span>
              )}
              {chipFeatures.map((f, i) => (
                <span key={i}
                  className="inline-flex items-center px-2.5 py-1 rounded-full text-[8.5px] font-medium"
                  style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.06)", color: "#4a4a4a" }}>
                  {f.split("(")[0].trim()}
                </span>
              ))}
              {extraCount > 0 && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[8.5px] font-bold"
                  style={{ background: "rgba(169,146,104,0.1)", border: "1px solid rgba(169,146,104,0.25)", color: "#A99268" }}>
                  +{extraCount} more
                </span>
              )}
            </div>
          )}

          {/* Description paragraph */}
          <p className="text-[#555555] text-[10px] font-light leading-relaxed">
            <span className="text-[#1c1917] font-semibold">Package Details: </span>
            {allFeatures.slice(0, 3).map(f => f.split("(")[0].trim()).join(" · ")}
            {allFeatures.length > 3 ? ` · +${allFeatures.length - 3} more.` : "."}
          </p>

          {/* Savings + countdown row */}
          <div className="flex items-center justify-between">
            {savePercent && savedAmount > 0 ? (
              <span className="inline-flex items-center gap-1 text-[#2A5C43] text-[8px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: "rgba(42,92,67,0.08)", border: "1px solid rgba(42,92,67,0.2)" }}>
                💚 Save ₹{savedAmount.toLocaleString("en-IN")} ({savePercent} OFF)
              </span>
            ) : <span />}
            <div className="flex items-center gap-1 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#8B222C] animate-ping shrink-0" />
              <span className="text-[#8B222C] font-mono text-[9px] font-bold">
                {String(timeLeft.hours).padStart(2,"0")}:{String(timeLeft.minutes).padStart(2,"0")}:{String(timeLeft.seconds).padStart(2,"0")}
              </span>
            </div>
          </div>

          {/* DARK Book Now button — connects to WhatsApp */}
          <a
            href={getWhatsAppBookingUrl(plan)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              e.stopPropagation();
              trackLead({ name: plan.title, value: plan.price, contentId: plan.shareId, source: "packages_card_book_now" });
            }}
            className="w-full py-3.5 rounded-2xl font-bold text-[14px] tracking-wide text-center transition-all duration-300 active:scale-[0.97] hover:bg-[#2e2e2b] block shadow-lg hover:shadow-xl select-none"
            style={{ background: "#191917", color: "#ffffff" }}
          >
            Book Now
          </a>

          {/* Share options row — WhatsApp and Copy Link */}
          <div className="flex items-center justify-between text-[9.5px] font-bold mt-1 px-1.5 select-none">
            <button
              onClick={(e) => { e.stopPropagation(); handleShare(e, plan); }}
              className="text-[#7A6C58] hover:text-[#A99268] transition-all cursor-pointer flex items-center gap-1"
            >
              📲 WhatsApp
            </button>
            <span className="text-[#d5c5b5] text-[10px]">·</span>
            <button
              onClick={(e) => copyShareLink(e, plan)}
              className="text-[#7A6C58] hover:text-[#A99268] transition-all cursor-pointer flex items-center gap-1"
            >
              🔗 {copiedPlanId === plan.shareId ? "Copied!" : "Copy Link"}
            </button>
          </div>
        </div>
      </motion.div>
    );
  };



  return (
    <section className="w-full bg-[#0a0a0c] text-white py-24 md:py-32 px-4 md:px-6 overflow-hidden relative">
      <div className="absolute top-[-100px] left-1/4 w-[600px] h-[600px] bg-[#C8B28B]/5 rounded-full blur-[150px] pointer-events-none select-none" />
      <div className="absolute bottom-[200px] right-1/4 w-[600px] h-[600px] bg-[#A99268]/3 rounded-full blur-[180px] pointer-events-none select-none" />

      <div className="container relative z-10">
        
        {/* Header Section */}
        <div className="text-center mb-16 md:mb-24 px-4">
          <motion.div
            initial={{ opacity: 0.85, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          >
            <span className="text-[#A99268] text-[10px] md:text-[11px] tracking-[0.4em] uppercase font-extrabold block mb-4">
              Timeless Stories
            </span>
            <h2 className="text-[40px] sm:text-[52px] md:text-[68px] leading-[1.05] tracking-[-0.03em] font-serif text-white font-light mb-6 text-balance">
              Exclusive <span className="italic text-[#A99268]">Dreamwed Collections</span>
            </h2>
            <p className="text-[15px] md:text-[18px] leading-relaxed text-zinc-400 max-w-xl mx-auto font-light">
              Tailored for couples seeking unmatched cinematic artistry. Every package delivers physical heirlooms and full-spectrum digital storytelling.
            </p>
            <div className="mt-8 inline-flex items-center gap-2 bg-[#A99268]/10 border border-[#A99268]/20 px-5 py-2.5 rounded-full text-[#A99268] text-xs font-bold uppercase tracking-wider animate-pulse">
              💡 Pro-Tip: Click or tap any package card to view actual wedding photos & complete details!
            </div>
          </motion.div>
        </div>

        {/* Sticky Sub-navigation Bar */}
        <div className="sticky top-[72px] md:top-[88px] z-30 py-4 bg-[#0a0a0c]/90 backdrop-blur-md border-b border-white/5 mb-16 select-none flex justify-center">
          <div className="flex gap-2 p-1 bg-[#121215] border border-white/5 rounded-full max-w-lg shadow-2xl">
            {["Wedding", "Engagement", "Haldi", "Add-ons"].map((sec) => (
              <button
                key={sec}
                onClick={() => {
                  const id = `sec-${sec.toLowerCase().replace(" ", "-")}`;
                  const target = document.getElementById(id);
                  if (target) {
                    const yOffset = -150;
                    const y = target.getBoundingClientRect().top + window.pageYOffset + yOffset;
                    window.scrollTo({ top: y, behavior: 'smooth' });
                  }
                }}
                className="px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-white transition-all hover:bg-white/5 active:scale-95 cursor-pointer"
              >
                {sec}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Restructured Sections */}
        <div id="pricing-grid-container" className="space-y-32">
          
          {/* SECTION 1: WEDDING PACKAGES */}
          <div id="sec-wedding" className="scroll-mt-36 space-y-12">
            <div className="text-center space-y-3">
              <span className="text-[#A99268] text-xs font-extrabold tracking-[0.3em] uppercase">Collections 01</span>
              <h3 className="text-3xl sm:text-4xl text-white font-normal font-serif italic">Wedding Collections</h3>
            </div>
            
            {/* Wedding Premium Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-6 max-w-7xl mx-auto items-stretch">
              {weddingPlans.map((plan) => renderCard(plan, true))}
            </div>

            {/* Standalone Wedding Row */}
            <div className="space-y-8 pt-12 border-t border-white/5">
              <div className="text-center space-y-2">
                <span className="text-zinc-500 text-[10px] font-bold tracking-[0.2em] uppercase">Standalone Wedding Coverages</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto items-stretch">
                {weddingStandalonePlans.map((plan) => renderCard(plan))}
              </div>
            </div>
          </div>

          {/* SECTION 2: ENGAGEMENT PACKAGES */}
          <div id="sec-engagement" className="scroll-mt-36 space-y-12">
            <div className="text-center space-y-3">
              <span className="text-[#A99268] text-xs font-extrabold tracking-[0.3em] uppercase">Collections 02</span>
              <h3 className="text-3xl sm:text-4xl text-white font-normal font-serif italic">Engagement Collections</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto items-stretch">
              {engagementPlans.map((plan) => renderCard(plan))}
            </div>
          </div>

          {/* SECTION 3: HALDI PACKAGES */}
          <div id="sec-haldi" className="scroll-mt-36 space-y-12">
            <div className="text-center space-y-3">
              <span className="text-[#A99268] text-xs font-extrabold tracking-[0.3em] uppercase">Collections 03</span>
              <h3 className="text-3xl sm:text-4xl text-white font-normal font-serif italic">Haldi Collections</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto items-stretch">
              {haldiPlans.map((plan) => renderCard(plan))}
            </div>
          </div>

          {/* SECTION 4: ADD-ONS */}
          <div id="sec-add-ons" className="scroll-mt-36 space-y-12">
            <div className="text-center space-y-3">
              <span className="text-[#A99268] text-xs font-extrabold tracking-[0.3em] uppercase">Customizations</span>
              <h3 className="text-3xl sm:text-4xl text-white font-normal font-serif italic">Premium Add-ons</h3>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto items-stretch">
              {addOnPlans.map((addon) => (
                <div key={addon.shareId} className="bg-[#121215] p-6 sm:p-8 rounded-[32px] border border-white/5 shadow-2xl flex flex-col justify-between hover:shadow-[0_20px_50px_rgba(169,146,104,0.06)] transition-all duration-500 hover:border-[#C8B28B]/40 group">
                  <div className="space-y-4">
                    <span className="inline-flex bg-white/5 text-[#A99268] border border-[#C8B28B]/20 px-3 py-1 rounded-full text-[9px] font-bold tracking-widest uppercase">Add-on Option</span>
                    <h4 className="text-[20px] font-normal leading-tight text-white">{addon.title}</h4>
                    <p className="text-[28px] font-normal text-[#A99268] numbers-pro">{addon.price}</p>
                    <p className="text-zinc-400 text-xs font-light leading-relaxed">{addon.desc}</p>
                    <div className="text-[10px] text-zinc-500 font-medium border-t border-white/5 pt-3">
                      {addon.details}
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/919995412955?text=${encodeURIComponent(`Hello Dreamwed Stories! 👋\n\nI would like to book the add-on: *${addon.title}* (${addon.price}).\n\nPlease let me know availability and how to proceed!`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackLead({ name: addon.title, category: "Add-on", value: addon.price, contentId: addon.shareId, source: "packages_addon_book" })}
                    className="mt-8 py-3 w-full rounded-[16px] border border-white/10 text-white hover:bg-[#C8B28B] hover:text-white hover:border-[#C8B28B] transition-all text-center text-xs font-bold uppercase tracking-wider block"
                  >
                    Book This Pack
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Lock Rates Callout */}
        <div className="mt-24 max-w-4xl mx-auto px-4 select-none">
          <div className="bg-[#C8B28B]/5 border border-dashed border-[#C8B28B]/20 rounded-[32px] p-8 md:p-10 text-center shadow-2xl relative overflow-hidden">
            <span className="inline-flex items-center gap-1.5 text-[#A99268] text-[10px] md:text-[11px] tracking-[0.25em] uppercase font-bold mb-4">
              <Lock size={12} className="text-[#A99268]" /> Lock Current Promo Rates
            </span>
            <h3 className="text-2xl md:text-3xl font-serif font-light text-white mb-3 leading-tight">
              Secure Your Date with Just <span className="text-[#A99268] font-normal">₹5,000/-</span>
            </h3>
            <p className="text-[13px] text-zinc-400 font-light max-w-xl mx-auto leading-relaxed mb-6">
              Reserve your date now to protect against seasonal price increases. The booking fee is fully adjustable to any package. Balance payment is required only on the wedding day.
            </p>
            <a
              href={`https://wa.me/919995412955?text=${encodeURIComponent(`Hello Dreamwed Stories! 👋\n\nI would like to lock in current promo rates with the ₹5,000 date reservation.\n\nPlease share the details to secure my date!`)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackLead({ name: "Date Reservation Lock", category: "Reservation", value: 5000, source: "packages_lock_rate_cta" })}
              className="inline-flex items-center gap-2 px-8 py-4 rounded-[16px] bg-[#C8B28B] hover:bg-[#B79F78] text-black text-xs uppercase tracking-widest font-bold transition-all shadow-[0_10px_25px_rgba(169,146,104,0.2)] hover:scale-[1.02]"
            >
              Secure My Promo Rates Now <ArrowRight size={14} />
            </a>
          </div>
        </div>

      </div>

      {/* DYNAMIC IMMERSIVE DETAILED MODAL */}
      <AnimatePresence>
        {activePlan !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
            onClick={() => setActivePlan(null)}
          >
            <motion.div
              initial={{ scale: 0.93, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.93, y: 30 }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="relative w-full max-w-4xl rounded-[40px] bg-[#121215] border border-white/5 overflow-y-auto md:overflow-hidden max-h-[90vh] md:max-h-[650px] shadow-[0_30px_80px_rgba(0,0,0,0.7)] grid grid-cols-1 md:grid-cols-2 text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setActivePlan(null)}
                className="absolute top-4 right-4 sm:top-6 sm:right-6 w-11 h-11 rounded-full bg-[#191917] hover:bg-black border border-black/10 flex items-center justify-center text-white shadow-xl transition-all hover:rotate-90 hover:scale-105 duration-300 z-50 cursor-pointer"
                title="Close popup"
              >
                <X size={22} strokeWidth={2.5} />
              </button>

              {/* Left Side Gallery */}
              <div className="relative aspect-[4/5] md:aspect-auto w-full h-full bg-zinc-950 overflow-hidden min-h-[300px] md:min-h-[550px] flex items-center justify-center group select-none">
                <div className="absolute inset-0 w-full h-full">
                  <img
                    src={activePlan.images[(currentSlide - 1 + activePlan.images.length) % activePlan.images.length]}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover filter blur-3xl scale-110 opacity-[0.22] select-none pointer-events-none"
                  />
                  <motion.img
                    key={`bg-${activePlan.images[currentSlide % activePlan.images.length]}`}
                    src={activePlan.images[currentSlide % activePlan.images.length]}
                    alt=""
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.25 }}
                    transition={{ duration: 0.8 }}
                    className="absolute inset-0 w-full h-full object-cover filter blur-3xl scale-110 opacity-25 select-none pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-black/45 z-0 pointer-events-none" />

                  <img
                    src={activePlan.images[(currentSlide - 1 + activePlan.images.length) % activePlan.images.length]}
                    alt=""
                    style={{ objectPosition: (activePlan.imagePositions && activePlan.imagePositions[(currentSlide - 1 + activePlan.images.length) % activePlan.images.length]) || activePlan.imagePosition || "center 30%" }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <motion.img
                    key={`fg-${activePlan.images[currentSlide % activePlan.images.length]}`}
                    src={activePlan.images[currentSlide % activePlan.images.length]}
                    alt="Dreamwed Stories Capture"
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8 }}
                    className="absolute inset-0 w-full h-full object-cover z-10" style={{ objectPosition: (activePlan.imagePositions && activePlan.imagePositions[currentSlide % activePlan.images.length]) || activePlan.imagePosition || "center 30%" }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30 pointer-events-none z-20" />
                </div>

                <div className="absolute bottom-6 left-6 right-6 space-y-1 text-white z-10 pointer-events-none">
                  <span className="text-[#A99268] text-[9px] font-bold tracking-[0.25em] uppercase block">Dreamwed Stories</span>
                  <h4 className="text-lg font-light tracking-tight text-white font-serif italic">
                    {activePlan.title.toLowerCase().includes("engagement") ? "Actual Engagement Captures" : activePlan.title.toLowerCase().includes("haldi") ? "Actual Haldi Captures" : "Actual Wedding Work Captures"}
                  </h4>
                  <p className="text-white/60 text-[9px] font-light">
                    Every pixel captured with high-fidelity professional optics.
                  </p>
                </div>

                <div className="absolute top-6 left-6 flex gap-1 bg-black/40 backdrop-blur-md px-2.5 py-1.5 rounded-full border border-white/5 z-10 pointer-events-none">
                  {activePlan.images.map((_, i) => (
                    <div 
                      key={i} 
                      className={`w-1 h-1 rounded-full transition-all duration-300 ${
                        (currentSlide % activePlan.images.length) === i ? "bg-[#C8B28B] scale-125" : "bg-white/40"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Right Side Detail */}
              <div className="p-6 sm:p-8 flex flex-col justify-between gap-3.5 md:h-[650px] md:overflow-hidden overflow-visible h-auto text-[#191917]" style={{ background: "#F7F5F0" }}>
                <div className="space-y-2 select-none">
                  <span className="inline-flex items-center gap-1 bg-[#A99268]/8 text-[#A99268] border border-[#A99268]/20 px-3 py-1 rounded-full text-[9px] font-bold tracking-widest uppercase">
                    {activePlan.modalTag || "Premium"} Collection
                  </span>
                  <h3 className="text-2xl sm:text-3xl text-[#191917] font-semibold tracking-tight font-serif leading-tight">
                    {activePlan.title.toLowerCase().includes("package") ? activePlan.title : `${activePlan.title} Package`}
                  </h3>
                  {/* Dynamic Pricing & Countdown Timer Block */}
                  <div className="flex flex-col gap-1.5 bg-[#8B222C]/4 border border-[#8B222C]/15 px-4 py-3 rounded-2xl select-none text-left">
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="text-[#8B222C] text-2xl sm:text-3xl font-extrabold tracking-tight select-none">
                        {activePlan.price}/-
                      </span>
                      <span className="text-zinc-500 text-xs line-through select-none">
                        Regular: {getRegularPrice(activePlan.price)}/-
                      </span>
                      <span className="text-[#2A5C43] bg-[#2A5C43]/10 border border-[#2A5C43]/20 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider">
                        Offer Price
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-zinc-700 font-mono text-[10px] border-t border-black/5 pt-1.5">
                      <span className="text-[#8B222C] flex items-center gap-1 font-sans font-semibold uppercase tracking-wide">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#8B222C] animate-ping shrink-0" />
                        Offer Closing In:
                      </span>
                      <span className="text-[#A99268] bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 rounded font-bold">
                        {String(timeLeft.hours).padStart(2, '0')}h
                      </span>
                      <span>:</span>
                      <span className="text-[#A99268] bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 rounded font-bold">
                        {String(timeLeft.minutes).padStart(2, '0')}m
                      </span>
                      <span>:</span>
                      <span className="text-[#A99268] bg-zinc-100 border border-zinc-200 px-1.5 py-0.5 rounded font-bold">
                        {String(timeLeft.seconds).padStart(2, '0')}s
                      </span>
                    </div>
                  </div>

                  {/* Immediately visible Special Promo Highlight (above scroll!) */}
                  {activePlan.preweddingOffer && (
                    <div className="bg-[#8B222C]/6 border border-[#8B222C]/25 px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-left">
                      <div className="w-7 h-7 rounded-full bg-[#8B222C]/10 flex items-center justify-center text-[#8B222C] shrink-0">
                        <Gift size={14} />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[#8B222C] text-[9px] font-black uppercase tracking-widest leading-tight">
                          Included Offer Bonus
                        </span>
                        <span className="text-[#191917] text-[11px] font-bold leading-snug block">
                          {activePlan.preweddingOffer}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="md:hidden flex justify-center pt-1 select-none pointer-events-none">
                    <motion.div
                      animate={{ y: [0, 6, 0] }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                      className="text-[#A99268] flex flex-col items-center gap-1"
                    >
                      <span className="text-[9px] font-semibold tracking-[0.25em] uppercase opacity-75">Scroll</span>
                      <svg className="w-5 h-5 stroke-[3.5]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </motion.div>
                  </div>
                </div>

                <div className="flex-grow md:overflow-y-auto pr-2 space-y-5 md:scrollbar-thin relative min-h-0 overflow-visible h-auto">
                  {/* Complete Deliverables FIRST so customers see all items immediately */}
                  <div className="space-y-3 relative">
                    <span className="text-[10px] text-zinc-700 tracking-wider uppercase font-bold block select-none">
                      All Included Items ({activePlan.features.length} Items):
                    </span>
                    <div className="space-y-2">
                      {activePlan.features.map((item, index) => {
                        const lower = item.toLowerCase();
                        const isHighlight =
                          lower.includes("save the date") ||
                          lower.includes("free") ||
                          lower.includes("pre-wedding") ||
                          lower.includes("100-pages");
                        return (
                          <div key={index} className={`flex items-start gap-2.5 text-xs leading-snug ${
                            isHighlight
                              ? "font-bold text-[#8B222C] bg-[#8B222C]/5 border border-[#8B222C]/20 rounded-xl px-3 py-2"
                              : "text-zinc-700 font-normal px-1"
                          }`}>
                            <span className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                              isHighlight ? "bg-[#8B222C]/15 text-[#8B222C]" : "bg-zinc-200/70 text-zinc-600"
                            }`}>
                              {isHighlight ? (
                                <Sparkles size={9} strokeWidth={3} />
                              ) : (
                                <Check size={9} strokeWidth={3} />
                              )}
                            </span>
                            <span>{item}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="w-full h-px bg-zinc-200/80" />

                  <p className="text-zinc-600 font-light text-xs leading-relaxed select-none">
                    {activePlan.desc}
                  </p>

                  {/* Malayalam Sentiment Quote (From Official Flyer) */}
                  {activePlan.quoteMalayalam && (
                    <div className="bg-[#b4975a]/10 border border-[#b4975a]/30 rounded-2xl p-3.5 text-center shadow-xs">
                      <p className="text-sm font-semibold text-[#8c6a23] italic" style={{ fontFamily: "'Cormorant Garamond', serif" }}>
                        {activePlan.quoteMalayalam}
                      </p>
                      <span className="text-[9px] font-bold text-[#b4975a] uppercase tracking-widest mt-1 block">
                        Special Package • {activePlan.packName || "Bride & Groom Pack 01"}
                      </span>
                    </div>
                  )}

                  {/* Special Bonus Highlight Banner */}
                  {activePlan.specialBanner && (
                    <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-center shadow-xs">
                      <p className="text-[10.5px] font-bold text-red-600 leading-relaxed uppercase tracking-wider">
                        {activePlan.specialBanner}
                      </p>
                    </div>
                  )}

                  {/* We Cover For You Sub-Section */}
                  {activePlan.weCover && (
                    <div className="border border-[#b4975a]/25 bg-[#b4975a]/5 p-4 rounded-2xl space-y-2.5 text-left shadow-xs">
                      <span className="block text-[#8c6a23] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                        🎥 We Cover For You...
                      </span>
                      <ul className="space-y-1.5 text-xs text-zinc-700">
                        {activePlan.weCover.map((item, idx) => (
                          <li key={idx} className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#b4975a] shrink-0" />
                            <span className="font-medium">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* What You Both Will Get Sub-Section */}
                  {activePlan.whatBothGet && (
                    <div className="border border-zinc-200 bg-white p-4 rounded-2xl space-y-2.5 text-left shadow-sm">
                      <div className="flex justify-between items-center border-b border-zinc-100 pb-2">
                        <span className="block text-zinc-900 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                          🎁 What You Both Will Get...
                        </span>
                        <span className="text-[10px] text-[#8c6a23] font-semibold italic">
                          For Bride &amp; Groom each:
                        </span>
                      </div>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-700 pt-1">
                        {activePlan.whatBothGet.map((item, idx) => {
                          const isAlbumHighlight = item.toLowerCase().includes("100-pages");
                          return (
                            <li
                              key={idx}
                              className={`flex items-start gap-2 ${
                                isAlbumHighlight
                                  ? "bg-amber-50/90 border border-amber-300/70 rounded-xl px-2.5 py-1.5 font-semibold text-amber-950 shadow-2xs"
                                  : ""
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${
                                  isAlbumHighlight ? "bg-[#b4975a]" : "bg-emerald-600"
                                }`}
                              />
                              <span className="leading-snug">{item}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Wedding Album Specifications Sub-Section */}
                  {activePlan.albumSpecs && (
                    <div className="border border-amber-400/40 bg-amber-500/5 p-4 rounded-2xl space-y-2 text-left shadow-xs">
                      <span className="block text-amber-900 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                        📖 Wedding Album Specifications
                      </span>
                      <ul className="grid grid-cols-2 gap-2 text-xs text-zinc-700">
                        {activePlan.albumSpecs.map((item, idx) => {
                          const isPagesHighlight = item.toLowerCase().includes("100 pages");
                          return (
                            <li
                              key={idx}
                              className={`flex items-center gap-2 ${
                                isPagesHighlight ? "font-bold text-amber-900" : "font-medium"
                              }`}
                            >
                              <span className="text-amber-600 font-bold">✓</span>
                              <span>{item}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Why Book This Package Highlights */}
                  <div className="border border-[#8B222C]/15 bg-[#8B222C]/4 p-4 rounded-2xl space-y-3 select-none text-left">
                    <span className="block text-[#8B222C] text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles size={11} className="animate-pulse text-[#8B222C]" />
                      Why Book This Package?
                    </span>
                    <div className="space-y-2.5 text-xs">
                      <div className="flex gap-2.5 items-start">
                        <span className="text-[#8B222C] mt-0.5 shrink-0">📁</span>
                        <div>
                          <strong className="text-[#191917] block">Full Photos in Google Drive</strong>
                          <span className="text-zinc-600 font-light text-[11px] block mt-0.5">
                            Get 100% original, uncompressed high-resolution digital files instantly shared via Google Drive with 1-year backup support.
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2.5 items-start">
                        <span className="text-[#8B222C] mt-0.5 shrink-0">👥</span>
                        <div>
                          <strong className="text-[#191917] block">Digital Gallery for Guests</strong>
                          <span className="text-zinc-600 font-light text-[11px] block mt-0.5">
                            Dedicated online digital gallery for your guests and family to easily view, celebrate, and download event photos.
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2.5 items-start">
                        <span className="text-[#8B222C] mt-0.5 shrink-0">📖</span>
                        <div>
                          <strong className="text-[#191917] block">Website Album Selection Support</strong>
                          <span className="text-zinc-600 font-light text-[11px] block mt-0.5">
                            Interactive online selection portal to seamlessly choose your favorite pictures for your heirloom albums from home.
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2.5 items-start">
                        <span className="text-[#8B222C] mt-0.5 shrink-0">💬</span>
                        <div>
                          <strong className="text-[#191917] block">Direct WhatsApp Previews & Live Support</strong>
                          <span className="text-zinc-600 font-light text-[11px] block mt-0.5">
                            Optimized mobile previews and direct WhatsApp integration for sharing reels and highlights on the go.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Standalone Value Breakdown */}
                  {(activePlan.shareId.startsWith("pkgWedding") || activePlan.shareId === "pkgLuxuryCard") && !activePlan.shareId.includes("Standalone") && (
                    <div className="bg-white border border-[#E6E1DA] p-4 rounded-2xl space-y-2.5 select-none shadow-sm">
                      <span className="block text-[#A99268] text-[9.5px] font-bold uppercase tracking-wider">
                        💎 Combined Package Value Breakdown
                      </span>
                      <div className="space-y-1.5 text-xs text-zinc-600 font-light">
                        <div className="flex justify-between">
                          <span>Standalone Wedding Day Coverage</span>
                          <span className="font-semibold text-zinc-800">₹44,999</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Standalone Reception Day Coverage</span>
                          <span className="font-semibold text-zinc-800">₹19,999</span>
                        </div>
                        <div className="flex justify-between text-[#A99268] font-medium">
                          <span>
                            {activePlan.shareId === "pkgWeddingBasicCard"
                              ? "Complimentary Save the Date (Photo Only)"
                              : "Complimentary Pre-Wedding Shoot"}
                          </span>
                          <span className="font-semibold">
                            {activePlan.shareId === "pkgWeddingBasicCard" ? "Worth ₹12,000" : "Worth ₹15,000"}
                          </span>
                        </div>
                        {activePlan.shareId === "pkgLuxuryCard" && (
                          <>
                            <div className="flex justify-between text-zinc-600">
                              <span>Dual-Side 4-Camera Upgrade & Drone</span>
                              <span className="font-semibold text-zinc-800">Worth ₹35,000</span>
                            </div>
                            <div className="flex justify-between text-zinc-600">
                              <span>Custom Handcrafted Album Box & Extras</span>
                              <span className="font-semibold text-zinc-800">Worth ₹15,000</span>
                            </div>
                          </>
                        )}
                        <div className="h-px bg-zinc-200 my-1" />
                        <div className="flex justify-between text-zinc-800 font-medium">
                          <span>Total Standalone Value</span>
                          <span className="font-bold">
                            {activePlan.shareId === "pkgWeddingBasicCard" ? "₹76,998" :
                             activePlan.shareId === "pkgWeddingPreCard" ? "₹74,998" : "₹1,29,998"}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#A99268] font-semibold text-[11px] pt-1">
                          <span>Special Combined Deal Price</span>
                          <span className="font-bold font-mono">{activePlan.price}/-</span>
                        </div>
                      </div>
                      <div className="bg-[#C8B28B]/15 border border-[#C8B28B]/25 px-3 py-1.5 rounded-xl text-center text-[10px] text-[#A99268] font-black uppercase tracking-wider">
                        INSTANT SAVINGS OF {
                          activePlan.shareId === "pkgWeddingBasicCard" ? "₹31,999 (42% OFF)" :
                          activePlan.shareId === "pkgWeddingPreCard" ? "₹19,999 (27% OFF)" :
                          "₹19,998 (15% OFF)"
                        }!
                      </div>
                    </div>
                  )}

                  <div className="h-2" />
                </div>

                <div className="w-full h-px bg-zinc-200/80 select-none" />

                <div className="space-y-2.5">
                  <a
                    href={getWhatsAppBookingUrl(activePlan)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 rounded-2xl text-center text-xs uppercase tracking-widest font-bold select-none block transition-all active:scale-95 shadow-lg hover:opacity-95"
                    onClick={() => {
                      trackLead({ name: activePlan.title, value: activePlan.price, contentId: activePlan.shareId, source: "packages_modal_book_now" });
                      setActivePlan(null);
                    }}
                    style={{ background: "#191917", color: "#ffffff" }}
                  >
                    Book Now — {activePlan.price}/-
                  </a>
                  <button
                    onClick={(e) => handleShare(e, activePlan)}
                    className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs uppercase tracking-widest font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md select-none"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="currentColor" className="text-white shrink-0">
                      <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824zm-3.423-14.416c-6.627 0-12 5.373-12 12 0 2.625.846 5.059 2.284 7.033l-1.491 5.442 5.623-1.475c1.859 1.078 4.01 1.699 6.304 1.699 6.627 0 12-5.373 12-12s-5.373-12-11.72-12.699z"/>
                    </svg>
                    Share Package on WhatsApp
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default PricingSection;
