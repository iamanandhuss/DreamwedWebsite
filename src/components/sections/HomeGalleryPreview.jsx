import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Images } from "lucide-react";

const GALLERY_HIGHLIGHTS = [
  {
    src: "/images/gallery/ceremony_01.jpg",
    title: "Temple Vows",
    subtitle: "Traditional Romance",
  },
  {
    src: "/images/album/sandeep-sandra/DSC00154.jpg",
    title: "Sandeep & Sandra",
    subtitle: "Heritage Elegance",
  },
  {
    src: "/images/stories/akash_parvathi/corridor_walk.jpg",
    title: "Akash & Parvathi",
    subtitle: "Bridal Walk",
  },
  {
    src: "/images/gallery/ceremony_02.jpg",
    title: "Quiet Joy",
    subtitle: "Candid Moments",
  },
  {
    src: "/images/album/sandeep-sandra/DSC00514.jpg",
    title: "Golden Details",
    subtitle: "Bridal Portraits",
  },
  {
    src: "/images/stories/akash_parvathi/outdoor_laughter.jpg",
    title: "Sunlit Laughter",
    subtitle: "Kerala Weddings",
  },
];

const HomeGalleryPreview = () => {
  return (
    <section className="w-full bg-[#0a0a0c] text-white py-16 sm:py-24 px-4 sm:px-6 md:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10 sm:mb-14">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#d4af37] font-semibold">
              <Images size={13} /> Wedding Gallery
            </span>
            <h2 className="text-[32px] sm:text-[44px] md:text-[54px] font-serif font-light leading-[1.08] tracking-[-0.03em] text-white">
              Moments Worth Reliving
            </h2>
            <p className="text-sm sm:text-base text-zinc-400 font-light leading-relaxed">
              Step into real Kerala wedding stories captured with timeless natural light and candid emotion.
            </p>
          </div>

          <Link
            to="/gallery"
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-[#b4975a] hover:bg-[#c8aa6a] text-zinc-950 font-semibold text-xs sm:text-sm uppercase tracking-[0.14em] transition-all duration-300 shadow-lg w-full sm:w-auto shrink-0"
          >
            Open Full Gallery
            <ArrowRight size={16} />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-5">
          {GALLERY_HIGHLIGHTS.map((item, idx) => (
            <motion.div
              key={item.src}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.5, delay: idx * 0.06 }}
            >
              <Link
                to="/gallery"
                className="group relative block aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 shadow-xl"
              >
                <img
                  src={item.src}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />
                <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#d4af37] font-semibold">
                      {item.subtitle}
                    </p>
                    <h3 className="text-sm sm:text-base font-serif font-normal text-white">
                      {item.title}
                    </h3>
                  </div>
                  <span className="hidden sm:inline-flex w-8 h-8 rounded-full bg-white/15 backdrop-blur-sm items-center justify-center text-white group-hover:bg-[#b4975a] group-hover:text-zinc-950 transition-colors shrink-0">
                    <ArrowRight size={14} />
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HomeGalleryPreview;
