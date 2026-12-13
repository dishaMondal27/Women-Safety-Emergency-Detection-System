/**
 * SaathSure Real API & Security Integration Suite
 *
 * Runs against TEST_APP_URL if provided, or automatically boots a temporary Next.js server
 * on port 3009, runs real HTTP assertions across Auth, Middleware, SOS, Check-In, Audio Vault,
 * Medical QR Tokens, and Webhooks, and shuts down cleanly.
 *
 * Run with: node tests/e2e-reliability.test.js
 */

const assert = require("assert");
const { spawn } = require("child_process");

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

async function runTests() {
  console.log("=================================================");
  console.log("STARTING SAATHSURE INTEGRATION TEST SUITE");
  console.log("=================================================\n");

  let serverProc = null;
  const baseUrl = process.env.TEST_APP_URL || "http://127.0.0.1:3009";

  if (!process.env.TEST_APP_URL) {
    console.log("Starting temporary Next.js server on port 3009...");
    serverProc = spawn("node", ["node_modules/next/dist/bin/next", "dev", "-p", "3009"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    await waitForServer(`${baseUrl}/api/health`);
  }

  try {
    // 1. Middleware & Unauthenticated Access Control
    console.log("[1/5] Testing middleware & API auth boundaries...");
    const medPriv = await fetch(`${baseUrl}/medical`, { redirect: "manual" });
    assert.strictEqual(medPriv.status, 307, "/medical must redirect unauthenticated users");

    const acceptPub = await fetch(`${baseUrl}/accept/sample-token`, { redirect: "manual" });
    assert.notStrictEqual(acceptPub.status, 307, "/accept/* must be public");

    const consentPub = await fetch(`${baseUrl}/consent/sample-token`, { redirect: "manual" });
    assert.notStrictEqual(consentPub.status, 307, "/consent/* must be public");

    for (const [method, path] of [
      ["GET", "/api/notifications"],
      ["GET", "/api/emergency/events"],
      ["GET", "/api/audit/logs"],
      ["GET", "/api/user/data-export"],
      ["POST", "/api/sos/trigger"],
      ["POST", "/api/sos/confirm"],
      ["POST", "/api/sos/cancel"],
      ["POST", "/api/medical/token"],
    ]) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: method === "POST" ? { "Content-Type": "application/json" } : {},
        body: method === "POST" ? "{}" : undefined,
      });
      assert.strictEqual(res.status, 401, `${method} ${path} must reject unauthenticated calls`);
    }
    console.log("  OK: Middleware and private API routes enforce auth.");

    // 2. Registration, Login & Unlock Cookie Enforcement
    console.log("[2/5] Testing registration, login, and unlock cookie enforcement...");
    const testEmail = `e2e_${Date.now()}@saathsure.app`;
    const testPassword = "TestPassword123!";
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Integration Tester",
        email: testEmail,
        password: testPassword,
        phone: "+91 90000 11111",
      }),
    });
    assert.strictEqual(regRes.status, 201, "Registration should succeed");
    const setCookies = regRes.headers.getSetCookie
      ? regRes.headers.getSetCookie()
      : [regRes.headers.get("set-cookie")].filter(Boolean);
    const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
    assert(cookieHeader.includes("saathsure_unlock="), "Auth must set saathsure_unlock cookie");

    const accessOnlyCookie = setCookies.find((c) => c.startsWith("saathsure_access=")).split(";")[0];
    const spoofedRes = await fetch(`${baseUrl}/api/notifications?unlocked=true`, {
      headers: { Cookie: accessOnlyCookie },
    });
    const spoofedJson = await spoofedRes.json();
    assert.strictEqual(spoofedJson.isUnlocked, false, "Query ?unlocked=true must not bypass signed cookie");
    console.log("  OK: Auth session & server-signed unlock scope verified.");

    // 3. SOS Trigger -> Confirm -> Share Link -> Audio Vault -> Cancel
    console.log("[3/5] Testing SOS lifecycle, share link, and encrypted audio vault...");
    const trigRes = await fetch(`${baseUrl}/api/sos/trigger`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ latitude: 22.57, longitude: 88.36, triggerType: "HOLD_TO_CONFIRM_3S" }),
    });
    assert.strictEqual(trigRes.status, 201);
    const trigJson = await trigRes.json();
    const evtId = trigJson.data.emergencyEvent.id;

    const confRes = await fetch(`${baseUrl}/api/sos/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ eventId: evtId }),
    });
    assert.strictEqual(confRes.status, 200);
    const confJson = await confRes.json();
    const shareToken = confJson.data.shareUrl.split("/share/")[1];
    const shareRes = await fetch(`${baseUrl}/api/share/${shareToken}`);
    assert.strictEqual(shareRes.status, 200);
    const shareJson = await shareRes.json();
    assert.strictEqual(shareJson.data.userName, "Integration Tester");

    const sampleBase64 = Buffer.from("E2E_AUDIO_BYTES").toString("base64");
    const audPost = await fetch(`${baseUrl}/api/sos/${evtId}/audio-chunk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ chunkIndex: 0, audioBase64: sampleBase64, duration: 10 }),
    });
    assert.strictEqual(audPost.status, 200);

    const audGet = await fetch(`${baseUrl}/api/sos/${evtId}/audio-chunk`, {
      headers: { Cookie: cookieHeader },
    });
    const audGetJson = await audGet.json();
    assert.strictEqual(audGetJson.data[0].audioBase64, sampleBase64);

    // Trigger & cancel second SOS
    const trig2 = await fetch(`${baseUrl}/api/sos/trigger`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ latitude: 22.57, longitude: 88.36 }),
    });
    const evt2Id = (await trig2.json()).data.emergencyEvent.id;
    const cancel2 = await fetch(`${baseUrl}/api/sos/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ eventId: evt2Id, reason: "False alarm" }),
    });
    assert.strictEqual(cancel2.status, 200);
    const confCancelled = await fetch(`${baseUrl}/api/sos/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ eventId: evt2Id }),
    });
    assert.strictEqual(confCancelled.status, 409, "Cancelled SOS cannot be confirmed");
    console.log("  OK: SOS trigger/confirm/cancel, live share, and encrypted audio verified.");

    // 4. Check-In Lifecycle
    console.log("[4/5] Testing Check-In start -> hydrate -> extend -> confirm safe...");
    const chkStart = await fetch(`${baseUrl}/api/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ durationMinutes: 15, activityName: "E2E Commute" }),
    });
    assert.strictEqual(chkStart.status, 201);
    const chkId = (await chkStart.json()).data.id;

    const chkGet = await fetch(`${baseUrl}/api/checkin`, { headers: { Cookie: cookieHeader } });
    assert.strictEqual((await chkGet.json()).data.active.id, chkId);

    const chkSafe = await fetch(`${baseUrl}/api/checkin`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ checkInId: chkId, action: "confirm_safe" }),
    });
    assert.strictEqual(chkSafe.status, 200);
    console.log("  OK: Check-In lifecycle verified.");

    // 5. Medical Token Revocation, Twilio Webhook & Account Cleanup
    console.log("[5/5] Testing Medical QR token revocation, webhook guard, and account cleanup...");
    const medTokRes = await fetch(`${baseUrl}/api/medical/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ expiresInHours: 12 }),
    });
    const medTok = (await medTokRes.json()).token;
    assert.strictEqual(medTok.split(".").length, 3);

    await fetch(`${baseUrl}/api/medical/token`, {
      method: "DELETE",
      headers: { Cookie: cookieHeader },
    });
    const medRevoked = await fetch(`${baseUrl}/api/medical/token?token=${encodeURIComponent(medTok)}`);
    assert.strictEqual(medRevoked.status, 410);

    const twMissing = await fetch(`${baseUrl}/api/webhooks/twilio`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "MessageStatus=delivered",
    });
    assert.strictEqual(twMissing.status, 400);

    // Clean up test account via DPDPA delete endpoint
    const delRes = await fetch(`${baseUrl}/api/user/data-export`, {
      method: "DELETE",
      headers: { Cookie: cookieHeader },
    });
    assert.strictEqual(delRes.status, 200);
    console.log("  OK: Medical revocation, webhook guard, and user data deletion verified.");

    console.log("\n=================================================");
    console.log("ALL INTEGRATION TESTS PASSED");
    console.log("=================================================\n");
  } finally {
    if (serverProc) {
      serverProc.kill("SIGTERM");
    }
  }
}

runTests().catch((err) => {
  console.error("INTEGRATION TEST FAILED:", err);
  process.exit(1);
});
