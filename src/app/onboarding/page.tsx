"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { IllustratedOnboarding } from "@/components/AuthScreens";
import { useAuth } from "@/lib/auth/index";

export default function OnboardingPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    router.prefetch("/login");
    if (isAuthenticated) {
      router.prefetch("/home");
    }
  }, [router, isAuthenticated]);

  const handleFinish = () => {
    if (typeof document !== "undefined") {
      document.cookie =
        "saathsure_onboarding_completed=true; Path=/; Max-Age=31536000; SameSite=Lax";
    }

    if (isAuthenticated) {
      router.replace("/home");
    } else {
      router.replace("/login");
    }
  };

  return <IllustratedOnboarding onFinish={handleFinish} />;
}
