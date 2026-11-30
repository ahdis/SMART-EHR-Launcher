/*
 * Copyright 2025 Commonwealth Scientific and Industrial Research
 * Organisation (CSIRO) ABN 41 687 119 230.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { nanoid } from "nanoid";
import { AppConfig } from "@/utils/configFile.ts";

/**
 * Minimal EHR-side implementation of SMART Web Messaging.
 * http://hl7.org/fhir/uv/smart-web-messaging/
 *
 * A SMART app launched by this launcher (either embedded in an iframe or in a
 * separate browser tab) can post messages to the launcher window. The launcher
 * replies on the same channel.
 */

export interface SmartWebMessage {
  // REQUIRED by the spec, but this launcher does not issue a
  // smart_web_messaging_handle (the authorisation server in front of the FHIR
  // server does), so apps may legitimately have nothing to send here.
  messagingHandle?: string;
  messageId: string;
  messageType: string;
  payload: Record<string, unknown>;
}

export interface SmartWebMessageResponse {
  messagingHandle?: string;
  messageId: string;
  responseToMessageId: string;
  additionalResponsesExpected?: boolean;
  payload: Record<string, unknown>;
}

/**
 * Type guard for the SMART Web Messaging envelope.
 * Anything else posted into this window (Vite HMR, browser extensions, ...) is ignored.
 */
export function isSmartWebMessage(data: unknown): data is SmartWebMessage {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return false;
  }

  const message = data as Partial<SmartWebMessage>;

  return (
    typeof message.messageId === "string" &&
    message.messageId !== "" &&
    typeof message.messageType === "string" &&
    message.messageType !== "" &&
    (message.messagingHandle === undefined ||
      typeof message.messagingHandle === "string") &&
    (message.payload === undefined ||
      (typeof message.payload === "object" &&
        message.payload !== null &&
        !Array.isArray(message.payload)))
  );
}

export function createSmartWebMessageResponse(
  message: SmartWebMessage,
  payload: Record<string, unknown>
): SmartWebMessageResponse {
  return {
    ...(message.messagingHandle
      ? { messagingHandle: message.messagingHandle }
      : {}),
    messageId: nanoid(),
    responseToMessageId: message.messageId,
    payload,
  };
}

/**
 * Replies to the window the message came from, restricted to that window's origin.
 */
export function respondToSmartWebMessage(
  event: MessageEvent,
  message: SmartWebMessage,
  payload: Record<string, unknown>
): void {
  const source = event.source as WindowProxy | null;
  if (!source) {
    return;
  }

  source.postMessage(
    createSmartWebMessageResponse(message, payload),
    event.origin
  );
}

function getOriginOrNull(url: string): string | null {
  try {
    return new URL(url, window.location.origin).origin;
  } catch {
    return null;
  }
}

/**
 * Origins allowed to send web messages to this launcher: the origins of every
 * configured app launch URL, the currently selected app launch URL, and this
 * launcher's own origin (for apps hosted alongside it).
 */
export function getAllowedAppOrigins(
  appList: AppConfig[],
  defaultApp: AppConfig | null | undefined,
  currentLaunchUrl: string
): string[] {
  const launchUrls = [
    ...appList.map((app) => app.launchUrl),
    defaultApp?.launchUrl ?? "",
    currentLaunchUrl,
  ];

  const origins = launchUrls
    .filter((launchUrl) => launchUrl !== "")
    .map(getOriginOrNull)
    .filter((origin): origin is string => origin !== null);

  return [...new Set([window.location.origin, ...origins])];
}

export function originIsAllowed(
  origin: string,
  allowedOrigins: string[]
): boolean {
  return origin !== "" && origin !== "null" && allowedOrigins.includes(origin);
}
