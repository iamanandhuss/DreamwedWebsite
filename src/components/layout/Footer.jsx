import React from "react";
import { Link } from "react-router-dom";
import { FaInstagram, FaFacebook, FaYoutube } from "react-icons/fa6";

const Footer = () => {
  return (
    <footer className="w-full bg-[#050505] rounded-t-3xl text-white border-t border-zinc-900/80">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 py-8 sm:py-10">

        {/* TOP SECTION */}
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-8">

          {/* LEFT */}
          <div className="space-y-3 max-w-sm">
            <div>
              <div className="text-4xl sm:text-5xl leading-none tracking-[-0.06em] font-light font-serif">
                DW
              </div>
              <p className="mt-1 text-[9px] tracking-[0.45em] text-zinc-500 uppercase font-semibold">
                Dreamwed Stories
              </p>
            </div>

            <p className="text-sm leading-relaxed text-zinc-400 font-light">
              Timeless wedding photography &amp; cinematic films for your big day.
            </p>

            {/* SOCIALS */}
            <div className="flex items-center gap-3 pt-1">
              <a 
                href="https://www.instagram.com/dreamwed_stories.co?igsh=MWxuOXZkcHZ2cWgwdw==" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="w-9 h-9 rounded-full border border-zinc-800 flex items-center justify-center hover:bg-white hover:text-black transition-all duration-300 text-sm"
              >
                <FaInstagram />
              </a>
              <a 
                href="https://www.facebook.com/dreamwedweddingphotography/" 
                target="_blank" 
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="w-9 h-9 rounded-full border border-zinc-800 flex items-center justify-center hover:bg-white hover:text-black transition-all duration-300 text-sm"
              >
                <FaFacebook />
              </a>
              <a 
                href="#" 
                aria-label="YouTube"
                className="w-9 h-9 rounded-full border border-zinc-800 flex items-center justify-center hover:bg-white hover:text-black transition-all duration-300 text-sm"
              >
                <FaYoutube />
              </a>
            </div>
          </div>

          {/* RIGHT LINKS */}
          <div className="grid grid-cols-2 gap-10 sm:gap-14">

            {/* PAGES */}
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.2em] text-zinc-500 font-semibold mb-3">
                Pages
              </h3>

              <div className="space-y-2">
                {[
                  { name: "Home", path: "/" },
                  { name: "About", path: "/about" },
                  { name: "Services", path: "/services" },
                  { name: "Packages", path: "/packages" },
                  { name: "Gallery", path: "/gallery" }
                ].map((item) => (
                  <Link
                    key={item.name}
                    to={item.path}
                    className="block text-sm text-zinc-300 hover:text-white transition-colors font-light"
                  >
                    {item.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* INFORMATION */}
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.2em] text-zinc-500 font-semibold mb-3">
                Information
              </h3>

              <div className="space-y-2">
                {[
                  { name: "Contact", path: "/contact" },
                  { name: "Privacy policy", path: "/policies" },
                  { name: "Terms", path: "/policies" }
                ].map((item) => (
                  <Link
                    key={item.name}
                    to={item.path}
                    className="block text-sm text-zinc-300 hover:text-white transition-colors font-light"
                  >
                    {item.name}
                  </Link>
                ))}
              </div>
            </div>

          </div>
        </div>

        {/* DIVIDER */}
        <div className="w-full h-px bg-zinc-900 mt-7"></div>

        {/* BOTTOM */}
        <div className="pt-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <p className="text-xs text-zinc-500 font-light numbers-pro">
            © 2026 Dreamwed Stories. All rights reserved.
          </p>
          <p className="text-[10px] text-zinc-600 tracking-widest uppercase font-semibold">
            Trivandrum, Kerala
          </p>
        </div>

      </div>
    </footer>
  );
};

export default Footer;