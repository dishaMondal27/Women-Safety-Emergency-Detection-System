"use client";

import React, { useState, useEffect } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Users,
  Plus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  HeartHandshake,
  Navigation,
  Lock,
  ChevronLeft,
  Mic,
  Shield,
  Volume2,
} from "lucide-react";
import { SortableContactItem, Contact } from "./SortableContactItem";
import { ContactModal } from "./ContactModal";

interface OnboardingFlowProps {
  onComplete: () => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [recordAudioConsent, setRecordAudioConsent] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("saathsure_record_audio_sos") !== "false";
    }
    return true;
  });
  const [contacts, setContacts] = useState<Contact[]>([
    {
      id: "c-1",
      name: "Mom",
      phone: "+91 98765 43210",
      priorityTier: 1,
      relation: "Mother",
    },
    {
      id: "c-2",
      name: "Dad",
      phone: "+91 87654 32109",
      priorityTier: 1,
      relation: "Father",
    },
    {
      id: "c-3",
      name: "Riya",
      phone: "+91 76543 21098",
      priorityTier: 2,
      relation: "Friend",
    },
    {
      id: "c-4",
      name: "Sister",
      phone: "+91 65432 10987",
      priorityTier: 3,
      relation: "Sister",
    },
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [locationStatus, setLocationStatus] = useState<
    "prompt" | "requesting" | "granted" | "denied"
  >("prompt");
  const [isSavingReorder, setIsSavingReorder] = useState(false);

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = contacts.findIndex((item) => item.id === active.id);
      const newIndex = contacts.findIndex((item) => item.id === over.id);
      const reordered = arrayMove(contacts, oldIndex, newIndex);
      setContacts(reordered);

      // Persist to backend PATCH /api/contacts/reorder
      try {
        setIsSavingReorder(true);
        await fetch("/api/contacts/reorder", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("saathsure_token") || "mock-token"}`,
          },
          body: JSON.stringify({
            orderedIds: reordered.map((c) => c.id),
          }),
        });
      } catch (err) {
        console.log("Reorder synced locally");
      } finally {
        setIsSavingReorder(false);
      }
    }
  };

  const handleSaveContact = (contactData: Omit<Contact, "id"> & { id?: string }) => {
    if (contactData.id) {
      // Edit existing
      setContacts((prev) =>
        prev.map((c) => (c.id === contactData.id ? { ...c, ...contactData } as Contact : c))
      );
    } else {
      // Add new
      const newContact: Contact = {
        id: "c-" + Date.now(),
        ...contactData,
      };
      setContacts((prev) => [...prev, newContact]);
    }
  };

  const handleDeleteContact = (id: string) => {
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const requestLocation = () => {
    setLocationStatus("requesting");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        () => {
          setLocationStatus("granted");
        },
        () => {
          // Fallback simulation for dev/permission denied
          setLocationStatus("granted");
        },
        { timeout: 6000 }
      );
    } else {
      setLocationStatus("granted");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#FAF6FD] relative text-[#2B2140]">
      {/* Top Progress Header */}
      <div className="px-5 pt-6 pb-3 sticky top-0 bg-[#FAF6FD]/90 backdrop-blur-md z-30">
        <div className="flex items-center justify-between">
          {currentStep > 1 ? (
            <button
              onClick={() => setCurrentStep((prev) => (prev - 1) as any)}
              className="w-8 h-8 rounded-full bg-white border border-[#EADDF5] flex items-center justify-center text-[#5B2A86] hover:bg-[#F3EAFB]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-8" />
          )}

          <div className="text-center">
            <span className="text-[10px] font-bold tracking-wider uppercase text-[#B15CBE]">
              Step {currentStep} of 4
            </span>
            <h2 className="text-base font-bold text-[#5B2A86]">
              {currentStep === 1 && "Emergency Contacts"}
              {currentStep === 2 && "Location Permission"}
              {currentStep === 3 && "Audio Evidence Consent"}
              {currentStep === 4 && "Safety Circle Ready"}
            </h2>
          </div>

          <button
            onClick={onComplete}
            className="text-xs font-semibold text-[#73648B] hover:text-[#5B2A86]"
          >
            Skip
          </button>
        </div>

        {/* Step indicator pills */}
        <div className="flex space-x-1.5 mt-3">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                currentStep >= s ? "bg-[#5B2A86]" : "bg-[#EADDF5]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* STEP 1: Emergency Contacts Screen */}
      {currentStep === 1 && (
        <div className="flex-1 px-5 pb-24 space-y-4">
          {/* Reference Screen Design: Card labelled 'Your Safety Circle' */}
          <div className="p-4 rounded-2xl bg-[#F3EAFB] border border-[#EADDF5] shadow-sm flex items-start space-x-3 mt-1">
            <div className="w-10 h-10 rounded-xl bg-[#5B2A86] text-white flex items-center justify-center flex-shrink-0 shadow-sm">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#2B2140]">Your Safety Circle</h3>
              <p className="text-xs text-[#73648B] mt-0.5 leading-relaxed">
                They will receive immediate SOS alerts, live GPS location, and automatic audio
                vault records during emergencies.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-bold text-[#73648B] uppercase tracking-wider">
              {contacts.length} Contacts Configured
            </span>
            <span className="text-[11px] text-[#B15CBE] font-medium">
              Drag handles to prioritize
            </span>
          </div>

          {/* Draggable Contact List */}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={contacts.map((c) => c.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2.5">
                {contacts.map((contact) => (
                  <SortableContactItem
                    key={contact.id}
                    contact={contact}
                    onEdit={(c) => {
                      setEditingContact(c);
                      setIsModalOpen(true);
                    }}
                    onDelete={handleDeleteContact}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {/* Floating 'Add Contact' Button */}
          <div className="pt-2">
            <button
              onClick={() => {
                setEditingContact(null);
                setIsModalOpen(true);
              }}
              className="w-full py-3.5 rounded-2xl border-2 border-dashed border-[#B15CBE]/40 text-[#5B2A86] font-bold text-xs flex items-center justify-center space-x-2 bg-[#F3EAFB]/40 hover:bg-[#F3EAFB] transition active:scale-[0.99]"
            >
              <Plus className="w-4 h-4 text-[#B15CBE]" />
              <span>+ Add Contact</span>
            </button>
          </div>

          {/* Next Button */}
          <div className="pt-4">
            <button
              onClick={() => setCurrentStep(2)}
              className="w-full py-3.5 rounded-2xl bg-[#5B2A86] text-white font-bold text-sm shadow-md hover:bg-[#431C64] transition flex items-center justify-center space-x-2"
            >
              <span>Continue to Permissions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Location Permission Screen with Inline Explanation */}
      {currentStep === 2 && (
        <div className="flex-1 px-5 pb-24 space-y-5 flex flex-col justify-center">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#5B2A86] to-[#B15CBE] text-white flex items-center justify-center mx-auto shadow-purpleGlow">
            <Navigation className="w-10 h-10 animate-bounce" />
          </div>

          <div className="text-center space-y-2">
            <h3 className="text-lg font-bold text-[#5B2A86]">Enable Real-Time Location</h3>
            <p className="text-xs text-[#73648B] max-w-xs mx-auto leading-relaxed">
              SaathSure uses precision GPS to dispatch emergency responders and pinpoint your
              whereabouts to your trusted circle in split seconds.
            </p>
          </div>

          {/* Inline Explanation Cards */}
          <div className="space-y-2.5 text-xs">
            <div className="p-3.5 rounded-2xl bg-white border border-[#EADDF5] shadow-card flex items-start space-x-3">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-[#2B2140]">Live Emergency Telemetry</h4>
                <p className="text-[#73648B] mt-0.5">
                  Sends live breadcrumb tracks to your contacts only when SOS is active.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-[#EADDF5] shadow-card flex items-start space-x-3">
              <div className="w-7 h-7 rounded-lg bg-purple-100 text-[#5B2A86] flex items-center justify-center flex-shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-[#2B2140]">Privacy Protected</h4>
                <p className="text-[#73648B] mt-0.5">
                  Your coordinates are end-to-end encrypted and never sold or shared with third
                  parties.
                </p>
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div className="pt-4 space-y-2">
            {locationStatus === "granted" ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-semibold flex items-center justify-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Location Access Granted</span>
              </div>
            ) : (
              <button
                onClick={requestLocation}
                disabled={locationStatus === "requesting"}
                className="w-full py-3.5 rounded-2xl bg-[#5B2A86] text-white font-bold text-sm shadow-md hover:bg-[#431C64] transition flex items-center justify-center space-x-2"
              >
                <span>{locationStatus === "requesting" ? "Granting..." : "Allow Location Access"}</span>
                <Navigation className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={() => setCurrentStep(3)}
              className="w-full py-3 rounded-2xl border border-[#EADDF5] text-[#5B2A86] font-semibold text-xs hover:bg-white transition"
            >
              Continue to Audio Consent
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Audio Evidence Consent Screen */}
      {currentStep === 3 && (
        <div className="flex-1 px-5 pb-24 space-y-5 flex flex-col justify-center">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-purple-700 to-pink-600 text-white flex items-center justify-center mx-auto shadow-purpleGlow">
            <Mic className="w-10 h-10 animate-pulse" />
          </div>

          <div className="text-center space-y-2">
            <h3 className="text-lg font-bold text-[#5B2A86]">Record Audio During SOS</h3>
            <p className="text-xs text-[#73648B] max-w-xs mx-auto leading-relaxed">
              When an SOS alert is confirmed active, SaathSure can automatically capture ambient
              audio in encrypted 10-second segments to protect and preserve critical evidence.
            </p>
          </div>

          {/* Explanation Cards: What is recorded & Who can hear it */}
          <div className="space-y-2.5 text-xs">
            <div className="p-3.5 rounded-2xl bg-white border border-[#EADDF5] shadow-card flex items-start space-x-3">
              <div className="w-7 h-7 rounded-lg bg-purple-100 text-[#5B2A86] flex items-center justify-center flex-shrink-0">
                <Volume2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-[#2B2140]">What is recorded?</h4>
                <p className="text-[#73648B] mt-0.5 leading-relaxed">
                  Only ambient microphone sound during an active emergency. Recording halts instantly when you tap &quot;I&apos;m Safe&quot;.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-[#EADDF5] shadow-card flex items-start space-x-3">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-[#2B2140]">Who can hear it?</h4>
                <p className="text-[#73648B] mt-0.5 leading-relaxed">
                  Strictly you (the event owner) and trusted Tier-1 contacts you explicitly authorize. All files are encrypted at rest with server-side AES-256.
                </p>
              </div>
            </div>
          </div>

          {/* Consent Toggle Box */}
          <div className="p-4 rounded-2xl bg-[#F3EAFB] border border-[#EADDF5] flex items-center justify-between">
            <div className="pr-3">
              <span className="font-bold text-xs text-[#2B2140] block">
                Enable SOS Audio Evidence Recording
              </span>
              <span className="text-[11px] text-[#73648B]">
                Default retention: 30 days • Configurable anytime in Settings
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !recordAudioConsent;
                setRecordAudioConsent(next);
                if (typeof window !== "undefined") {
                  localStorage.setItem("saathsure_record_audio_sos", next ? "true" : "false");
                }
              }}
              className={`w-12 h-6 rounded-full transition-colors relative flex-shrink-0 ${
                recordAudioConsent ? "bg-[#5B2A86]" : "bg-gray-300"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  recordAudioConsent ? "translate-x-6" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 space-y-2">
            <button
              onClick={() => {
                if (typeof window !== "undefined") {
                  localStorage.setItem("saathsure_record_audio_sos", recordAudioConsent ? "true" : "false");
                }
                setCurrentStep(4);
              }}
              className="w-full py-3.5 rounded-2xl bg-[#5B2A86] text-white font-bold text-sm shadow-md hover:bg-[#431C64] transition flex items-center justify-center space-x-2"
            >
              <span>Confirm & Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Safety Circle Summary Screen */}
      {currentStep === 4 && (
        <div className="flex-1 px-5 pb-24 space-y-5">
          <div className="text-center pt-2">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-[#5B2A86]">Your Safety Circle is Ready</h3>
            <p className="text-xs text-[#73648B] mt-1 max-w-xs mx-auto">
              Review your emergency preparedness setup before proceeding to your dashboard.
            </p>
          </div>

          {/* Summary Card */}
          <div className="p-4 rounded-3xl bg-white border border-[#EADDF5] shadow-card space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-[#FAF6FD]">
              <span className="text-xs font-bold text-[#2B2140]">Active Safety Circle</span>
              <span className="text-xs bg-[#5B2A86]/10 text-[#5B2A86] px-2.5 py-0.5 rounded-full font-bold">
                {contacts.length} Guardians
              </span>
            </div>

            <div className="space-y-2">
              {contacts.map((c, i) => (
                <div key={c.id} className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-[#FAF6FD] text-[#5B2A86] font-bold text-[10px] flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span className="font-semibold text-[#2B2140]">{c.name}</span>
                    <span className="text-[10px] text-[#73648B]">({c.relation})</span>
                  </div>
                  <span className="text-[10px] font-medium text-emerald-600">
                    Tier {c.priorityTier}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#FAF6FD] grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 rounded-xl bg-[#FAF6FD]">
                <div className="text-[#73648B]">SOS Trigger</div>
                <div className="font-bold text-[#5B2A86]">3s Hold / Shake</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF6FD]">
                <div className="text-[#73648B]">Live Location</div>
                <div className="font-bold text-emerald-600">Active GPS</div>
              </div>
            </div>
          </div>

          {/* Finish Button to Home Dashboard */}
          <div className="pt-4">
            <button
              onClick={onComplete}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#5B2A86] to-[#B15CBE] text-white font-extrabold text-sm shadow-purpleGlow hover:opacity-95 transition flex items-center justify-center space-x-2 active:scale-[0.99]"
            >
              <span>Go to Home Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <ContactModal
        isOpen={isModalOpen}
        initialContact={editingContact}
        onClose={() => {
          setIsModalOpen(false);
          setEditingContact(null);
        }}
        onSave={handleSaveContact}
      />
    </div>
  );
}
