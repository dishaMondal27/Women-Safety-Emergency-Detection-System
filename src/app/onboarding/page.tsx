"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { IllustratedOnboarding } from "@/components/AuthScreens";
import { useAuth } from "@/lib/auth";

export default function OnboardingPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  const handleFinish = () => {
    // Remember onboarding completion in a cookie so it only shows once
    if (typeof document !== "undefined") {
      document.cookie = "saathsure_onboarding_completed=true; Path=/; Max-Age=31536000; SameSite=Lax";
    }

    if (isAuthenticated) {
      router.replace("/home");
    } else {
      router.replace("/login");
    }
  };

  return <IllustratedOnboarding onFinish={handleFinish} />;
}
