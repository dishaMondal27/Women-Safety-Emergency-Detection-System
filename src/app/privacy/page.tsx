import React from "react";
import Link from "next/link";
import { Shield, Lock, ArrowLeft, AlertCircle, FileCheck, CheckCircle2 } from "lucide-react";

export default function PrivacyPage() {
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
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-[#5B2A86] dark:text-[#EADDF5]">
                SaathSure Privacy Policy
              </h1>
              <p className="text-xs text-[#73648B] dark:text-[#A798C0]">
                Compliance with Digital Personal Data Protection Act, 2023 (India)
              </p>
            </div>
          </div>
        </div>

        {/* Legal Draft Warning */}
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong>Notice to Users &amp; Counsel:</strong> This draft policy articulates technical data
            minimization, encryption, retention, and deletion architectures. It is marked as a draft
            to be reviewed and ratified by qualified legal counsel prior to formal certification.
          </div>
        </div>

        {/* Policy Body */}
        <div className="space-y-6 text-xs text-[#524365] dark:text-[#C5B7DB] leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              1. Principles of Data Minimization
            </h2>
            <p>
              SaathSure collects strictly the minimum information essential to preserve personal safety and
              dispatch emergency telemetry. We do not sell, rent, monetize, or profile user data for advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              2. Data We Collect and Why
            </h2>
            <ul className="list-disc list-inside space-y-1.5 pl-1">
              <li>
                <strong>GPS Coordinates &amp; Background Location:</strong> Captured only during an armed SOS,
                active Safety Check-In, Trip Mode, or when Protection Mode is turned on.
              </li>
              <li>
                <strong>Audio Snippets (Evidence Vault):</strong> Recorded in 10-second encrypted chunks on SOS trigger,
                only when the user has opted-in via Settings.
              </li>
              <li>
                <strong>Emergency Contacts:</strong> Names and phone numbers stored to dispatch automated SMS/call alerts.
              </li>
              <li>
                <strong>Medical ID (Optional):</strong> Blood type, allergies, and emergency notes accessible solely via
                signed short-lived QR tokens.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              3. Who Can See Your Data
            </h2>
            <p>
              Access is strictly constrained to the user and the verified emergency contacts designated in Tier-1, Tier-2,
              and Tier-3 circles. All emergency link accesses generate an immutable entry in the user&apos;s
              Audit Log.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              4. Data Retention &amp; Auto-Purging
            </h2>
            <p>
              Audio evidence automatically expires and is permanently erased after the user-configured retention
              window (30 days default, or 90 days). Location breadcrumbs are cleared after session resolution.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              5. User Rights Under DPDPA 2023 (India)
            </h2>
            <p>
              In accordance with Section 11, 12, and 13 of the Digital Personal Data Protection Act, users hold the absolute right to:
            </p>
            <ul className="list-disc list-inside space-y-1 pl-1">
              <li>Export all stored data in machine-readable JSON format at any time.</li>
              <li>Withdraw consent for location, microphone, or contact sharing with immediate effect.</li>
              <li>Request irrevocable hard-deletion of their account and all associated telemetry.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-[#2B2140] dark:text-white">
              6. Grievance Officer &amp; Inquiries
            </h2>
            <p>
              For privacy grievances or rights requests, contact the designated Data Protection Officer at:{" "}
              <a href="mailto:privacy@saathsure.app" className="font-bold underline text-[#5B2A86] dark:text-[#DC96E6]">
                privacy@saathsure.app
              </a>.
            </p>
          </section>
        </div>

        <div className="pt-4 border-t border-[#EADDF5] dark:border-[#38264F] flex justify-between items-center text-[11px] text-[#73648B]">
          <span>Effective Date: September 2026</span>
          <Link href="/terms" className="font-bold text-[#5B2A86] dark:text-[#DC96E6] hover:underline">
            View Terms of Service &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
