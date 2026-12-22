import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Menu, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

const NAV_LINKS = [
  { label: 'Product', href: '#product' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Solutions', href: '#solutions' },
  { label: 'About', href: '#about' },
  { label: 'FAQ', href: '#faq' },
];

export function LandingNavbar({ onScrollTo }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (e, href) => {
    e.preventDefault();
    setMobileOpen(false);
    onScrollTo(href.replace('#', ''));
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#E6EAF0] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* LEFT: Logo + Product Name */}
        <a
          href="#top"
          onClick={(e) => handleNavClick(e, '#top')}
          className="flex shrink-0 items-center gap-2.5 focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4169E1] text-white shadow-sm shadow-[#4169E1]/25">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-bold tracking-tight text-[#172B4D]">
              InvoiceGuard <span className="text-[#4169E1]">AI</span>
            </span>
          </div>
        </a>

        {/* CENTER: Desktop Nav Links */}
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => handleNavClick(e, item.href)}
              className="text-sm font-medium text-[#667085] transition-colors hover:text-[#172B4D]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* RIGHT: Contact + Explore Platform */}
        <div className="hidden items-center gap-4 lg:flex">
          <a
            href="#contact"
            onClick={(e) => handleNavClick(e, '#contact')}
            className="text-sm font-medium text-[#667085] transition-colors hover:text-[#172B4D]"
          >
            Contact
          </a>
          <button
            type="button"
            onClick={() => onScrollTo('showcase')}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#4169E1] px-4 text-sm font-semibold text-white shadow-sm shadow-[#4169E1]/25 transition-all hover:bg-[#3558C9] focus:ring-2 focus:ring-[#4169E1]/30 focus:outline-none"
          >
            Explore Platform
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6EAF0] bg-white text-[#172B4D] transition-colors hover:bg-[#F7F9FC] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#E6EAF0] bg-white lg:hidden"
          >
            <nav className="flex flex-col gap-1 px-4 py-4" aria-label="Mobile navigation">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  className="flex h-11 items-center rounded-xl px-3 text-sm font-medium text-[#172B4D] transition-colors hover:bg-[#F7F9FC]"
                >
                  {item.label}
                </a>
              ))}
              <a
                href="#contact"
                onClick={(e) => handleNavClick(e, '#contact')}
                className="flex h-11 items-center rounded-xl px-3 text-sm font-medium text-[#172B4D] transition-colors hover:bg-[#F7F9FC]"
              >
                Contact
              </a>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onScrollTo('showcase');
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#4169E1] px-4 text-sm font-semibold text-white shadow-sm shadow-[#4169E1]/25 transition-colors hover:bg-[#3558C9]"
                >
                  Explore Platform
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
