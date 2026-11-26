"use client";
import { useEffect, useState } from "react";
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
type Production = {
  worker_enabled: boolean;
  automated_stories_enabled: boolean;
  animation_configured: boolean;
  ai_speech_configured: boolean;
};
type Connections = {
  automatic_publishing_enabled: boolean;
  calendar_sync_enabled: boolean;
  connections: { channel_key: string; provider: string }[];
};
type Channel = { key: string };
export default function AutomationStatus({
  className = "z-help-text",
}: {
  className?: string;
}) {
  const [message, setMessage] = useState("Checking automation status…");
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      try {
        const responses = await Promise.all(
          [
            "/production/status",
            "/connections/status",
            "/channels",
            "/health",
          ].map((path) =>
            fetch(API + "/api" + path, {
              credentials: "include",
              cache: "no-store",
              signal: controller.signal,
            }),
          ),
        );
        if (responses.some((r) => !r.ok)) throw new Error("Status unavailable");
        const [production, connections, channelData, health] =
          (await Promise.all(responses.map((r) => r.json()))) as [
            Production,
            Connections,
            { channels: Channel[] },
            { generation_mode: string },
          ];
        const worker = production.worker_enabled
          ? "Worker enabled."
          : "Worker disabled.";
        const stories = !production.automated_stories_enabled
          ? "Stories currently start manually."
          : !production.worker_enabled
            ? "Automatic stories are waiting for the worker."
            : health.generation_mode === "demo"
              ? "Automatic stories use demo templates."
              : !production.ai_speech_configured
                ? "Automatic stories need AI provider setup."
                : health.generation_mode === "openai"
                  ? "Automatic AI stories enabled."
                  : "Story provider setup needs checking.";
        const missingProviders = [
          !production.ai_speech_configured && "OpenAI",
          !production.animation_configured && "Runway",
        ].filter(Boolean);
        const providers = missingProviders.length
          ? `${missingProviders.join(" and ")} setup needed.`
          : "Generation credentials configured; live provider access has not been checked.";
        const connected =
          channelData.channels.length > 0 &&
          channelData.channels.every((c) =>
            ["google", "instagram"].every((provider) =>
              connections.connections.some(
                (connection) =>
                  connection.channel_key === c.key &&
                  connection.provider === provider,
              ),
            ),
          );
        const publishing = !connections.automatic_publishing_enabled
          ? "Automatic publishing is off."
          : !production.worker_enabled
            ? "Publishing is waiting for the worker."
            : !connected
              ? "Publishing is waiting for channel authorization."
              : "Scheduled publishing is enabled for approved videos only.";
        const accounts = connected
          ? "Channel authorizations saved."
          : "Connect the channel accounts in Publishing Queue.";
        const calendar = connections.calendar_sync_enabled
          ? "Calendar sync enabled; Google authorization is required."
          : "Google Calendar sync is off.";
        if (active)
          setMessage(
            `${worker} ${stories} ${providers} ${publishing} ${accounts} ${calendar}`,
          );
      } catch {
        if (active)
          setMessage(
            "Automation status is unavailable. Check the app connection and Publishing Queue before relying on a schedule.",
          );
      }
    }
    void load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
    };
  }, []);
  return (
    <p className={className} role="status">
      {message}
    </p>
  );
}
