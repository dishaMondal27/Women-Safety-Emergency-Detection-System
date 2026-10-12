import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, AlertCircle, PhoneCall, Scale } from "lucide-react";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FAF6FD] dark:bg-[#150F1F] text-[#2B2140] dark:text-[#EADDF5] p-4 md:p-8 flex justify-center">
      <div className="max-w-3xl w-full bg-white dark:bg-[#1E1428] rounded-3xl border border-[#EADDF5] dark:border-[#38264F] shadow-xl p-6 md:p-10 space-y-8">
        {/* Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#5B2A86] dark:text-[#DC96E6] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to SaathSure</span>
          </Link>
          <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
            DRAFT FOR LEGAL REVIEW
          </span>
        </div>

        {/* Header */}
        <div className="space-y-2 border-b border-[#EADDF5] dark:border-[#38264F] pb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-[#5B2A86] dark:text-[#DC96E6] flex items-center justify-center font-bold">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-[#5B2A86] dark:text-[#EADDF5]">
                SaathSure Terms of Service
              </h1>
              <p className="text-xs text-[#73648B] dark:text-[#A798C0]">
                Terms, System Limitations &amp; Critical Emergency Disclaimers
              </p>
            </div>
          </div>
        </div>

        {/* Vital 112 Disclaimer */}
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-400 text-xs text-rose-950 dark:text-rose-100 space-y-2">
          <div className="flex items-center space-x-2 font-black text-rose-700 dark:text-rose-400 text-sm">
            <PhoneCall className="w-4 h-4" />
            <span>IMPORTANT EMERGENCY NOTICE &bull; CALL 112 FIRST</span>
          </div>
          <p className="leading-relaxed">
            SaathSure is an independent, non-governmental companion tool that alerts your chosen private contacts.
            <strong> It is NOT connected directly to police control rooms, fire services, or government dispatchers.</strong>{" "}
            In any situation involving imminent bodily peril, call <strong>112 (National Emergency Helpline)</strong>{" "}
            or <strong>1091 (Women Helpline)</strong> immediately.
          </p>
        </div>

        {/* Terms Body */}
        <div className="space-y-6 text-xs text-[#524365] dark:text-[#C5B7DB] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              1. Age &amp; Eligibility Requirement
            </h2>
            <p>
              You must be at least 18 years of age to register an account and utilize SaathSure independently.
              Minors may only use the application under explicit supervision of a parent or legal guardian.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              2. System Dependencies &amp; Limitations
            </h2>
            <p>
              SaathSure depends upon third-party cellular carriers, GPS satellite triangulation, device battery reserve,
              and operating system foreground services. You acknowledge that:
            </p>
            <ul className="list-disc list-inside space-y-1.5 pl-1">
              <li>GPS fixes may lose accuracy indoors, in basements, or during adverse weather.</li>
              <li>Network outages or SIM credit exhaustion may delay SMS or data packet delivery.</li>
              <li>Battery saver aggressive killing by OEM operating systems can restrict background operations unless Protection Mode is enabled.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              3. Protection Mode Operational Notice
            </h2>
            <p>
              All continuous background safety features—including voice distress detection, BLE button auto-reconnect,
              route deviation alerting, and fall detection—require Protection Mode to remain active while the screen is locked.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              4. No Warranty on Emergency Outcomes
            </h2>
            <p>
              To the fullest extent permissible by Indian law, SaathSure, its developers, and affiliates provide this service on
              an &quot;as-is&quot; basis without warranty of any kind. SaathSure is a supplementary personal safety tool and cannot
              guarantee prevention of physical harm or threat.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              5. Jurisdiction &amp; Dispute Resolution
            </h2>
            <p>
              These terms shall be governed by and construed in accordance with the laws of the Republic of India.
              Courts in West Bengal, India shall have exclusive jurisdiction over all claims or controversies.
            </p>
          </section>
        </div>

        <div className="pt-4 border-t border-[#EADDF5] dark:border-[#38264F] flex justify-between items-center text-[11px] text-[#73648B]">
          <span>Effective Date: September 2026</span>
          <Link href="/privacy" className="font-bold text-[#5B2A86] dark:text-[#DC96E6] hover:underline">
            View Privacy Policy &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
