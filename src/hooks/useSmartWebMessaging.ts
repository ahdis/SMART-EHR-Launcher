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

import { useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import useConfig from "@/hooks/useConfig.ts";
import useLauncherQuery from "@/hooks/useLauncherQuery.ts";
import useActivePage from "@/hooks/useActivePage.ts";
import usePatientTabs from "@/hooks/usePatientTabs.ts";
import { PATIENT_TABS } from "@/contexts/PatientTabsContext.tsx";
import {
  getAllowedAppOrigins,
  isSmartWebMessage,
  originIsAllowed,
  respondToSmartWebMessage,
  SmartWebMessage,
} from "@/utils/smartWebMessaging.ts";
import { closeLaunchedAppIfRequested } from "@/utils/launchedAppWindow.ts";

const PATIENT_SUMMARY_PATH = "/";

/**
 * EHR-side listener for SMART Web Messaging (http://hl7.org/fhir/uv/smart-web-messaging/).
 *
 * A launched SMART app - e.g. Smart Forms, embedded in an iframe or opened in a
 * separate browser tab - posts messages to this launcher window. Handled types:
 *
 * - "status.handshake": replied to with an empty payload.
 * - "ui.done": the app finished its work, which for a form-filling app means a
 *   new DocumentReference was written for the current patient. The launcher
 *   closes the app activity (returns to the patient summary if the embedded app
 *   view is open, closes the app's browser tab if its config says so), switches
 *   to the "Document References" tab and refetches the list so that the new
 *   document shows up.
 *
 * Everything else is replied to with a failure payload, so apps are not left
 * waiting for a response.
 */
function useSmartWebMessaging() {
  const queryClient = useQueryClient();

  const { appList, defaultApp } = useConfig();
  const { query } = useLauncherQuery();
  const { switchActivePage } = useActivePage();
  const { setActiveTab } = usePatientTabs();
  const { enqueueSnackbar } = useSnackbar();

  const allowedOrigins = useMemo(
    () => getAllowedAppOrigins(appList, defaultApp, query.launch_url),
    [appList, defaultApp, query.launch_url]
  );

  // The listener is registered once, so it reads the current values via a ref
  // instead of re-subscribing on every render.
  const latestRef = useRef({
    allowedOrigins,
    switchActivePage,
    setActiveTab,
    enqueueSnackbar,
    queryClient,
  });

  useEffect(() => {
    latestRef.current = {
      allowedOrigins,
      switchActivePage,
      setActiveTab,
      enqueueSnackbar,
      queryClient,
    };
  });

  useEffect(() => {
    function handleUiDone() {
      const { switchActivePage, setActiveTab, enqueueSnackbar, queryClient } =
        latestRef.current;

      // Refetch the DocumentReference list so the newly created document shows up
      queryClient.invalidateQueries({
        predicate: (query) =>
          typeof query.queryKey[0] === "string" &&
          query.queryKey[0].startsWith("documentReferences"),
      });

      setActiveTab(PATIENT_TABS.documentReferences);

      // Close the app activity - the embedded app view is the only "activity"
      // this launcher hosts. switchActivePage() closes open snackbars, so notify
      // the user afterwards.
      if (window.location.pathname !== PATIENT_SUMMARY_PATH) {
        switchActivePage(PATIENT_SUMMARY_PATH);
      }

      enqueueSnackbar(
        "App reported that it is done - refreshed the patient's document references",
        { variant: "success" }
      );

      // Close the tab the app was launched into, if its config asked for that.
      // Done last: the response to the message has already been posted, and
      // closing the app's tab hands the focus back to this one
      closeLaunchedAppIfRequested();
    }

    function handleSmartWebMessage(
      event: MessageEvent,
      message: SmartWebMessage
    ) {
      switch (message.messageType) {
        case "status.handshake":
          respondToSmartWebMessage(event, message, {});
          return;
        case "ui.done":
          respondToSmartWebMessage(event, message, { status: "success" });
          handleUiDone();
          return;
        case "scratchpad.create":
        case "scratchpad.update":
        case "scratchpad.delete":
        case "scratchpad.read":
        case "fhir.http":
          respondToSmartWebMessage(event, message, {
            status: "501 Not Implemented",
          });
          return;
        default:
          respondToSmartWebMessage(event, message, {
            status: "failure",
            statusDetail: {
              text: `Message type "${message.messageType}" is not supported by this EHR launcher`,
            },
          });
          return;
      }
    }

    function handleMessage(event: MessageEvent) {
      if (!isSmartWebMessage(event.data)) {
        return;
      }

      const message: SmartWebMessage = {
        ...event.data,
        payload: event.data.payload ?? {},
      };

      if (!originIsAllowed(event.origin, latestRef.current.allowedOrigins)) {
        console.warn(
          `Ignored SMART web message "${message.messageType}" from unexpected origin ${event.origin}`
        );
        return;
      }

      handleSmartWebMessage(event, message);
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);
}

export default useSmartWebMessaging;
