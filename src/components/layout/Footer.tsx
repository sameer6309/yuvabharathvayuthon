import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/BrandLogo";

export function Footer() {
  return (
    <footer className="no-print border-t border-slate-200 bg-[#10283F] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo variant="dark" size="lg" showTagline />
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
              A skills-first, consent-controlled career intelligence platform connecting students,
              mentors, colleges, competition organisers, and employers across India.
            </p>
            <p className="mt-3 inline-block rounded-md border border-teal-400/30 bg-teal-400/10 px-2.5 py-1 text-xs text-teal-100">
              Verified Opportunities — Direct Apply redirects directly to official application portals.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/" className="hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white">
                  About Yuva Bharath
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-white">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/opportunities" className="hover:text-white">
                  Opportunities
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Role Portals & Trust
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/login/student" className="hover:text-white">
                  Student Login
                </Link>
              </li>
              <li>
                <Link href="/login/mentor" className="hover:text-white">
                  Mentor Login
                </Link>
              </li>
              <li>
                <Link href="/login/organiser" className="hover:text-white">
                  Organiser Login
                </Link>
              </li>
              <li>
                <Link href="/login/recruiter" className="hover:text-white">
                  Recruiter Login
                </Link>
              </li>
              <li>
                <Link href="/login/college" className="hover:text-white">
                  College Login
                </Link>
              </li>
              <li>
                <Link href="/login/government" className="hover:text-white">
                  Government Login
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white">
                  Terms & Conditions
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Yuva Bharath Initiative. All rights reserved.</p>
          <p>Consent-first student data sharing • Transparent skill verification</p>
        </div>
      </div>
    </footer>
  );
}
