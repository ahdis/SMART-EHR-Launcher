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

import CopyButton from "@/components/CopyButton.tsx";
import { Button } from "@/components/ui/button.tsx";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip.tsx";
import useActivePage from "@/hooks/useActivePage.ts";
import useConfig from "@/hooks/useConfig.ts";
import useLaunchUrl from "@/hooks/useLaunchUrl.ts";
import { appClosesOnDone } from "@/utils/configFile.ts";
import { rememberLaunchedApp } from "@/utils/launchedAppWindow.ts";
import { ArrowRight, CircleAlert } from "lucide-react";
import type { MouseEvent } from "react";
import useLauncherQuery from "../../hooks/useLauncherQuery";
import { getValidationErrors } from "../../lib/URLValidation";

function LaunchButton() {
  // The URL to launch the user-specified app
  const { query, launch } = useLauncherQuery();

  const { switchActivePage } = useActivePage();

  const { appList, defaultApp } = useConfig();

  const launchUrl = useLaunchUrl(query, launch);

  const isEmbeddedView = launch.is_embedded_view;
  const appName = query.app_name !== "" ? query.app_name : "SMART app";

  const validationErrors = getValidationErrors(launch, query);

  // Event Handlers
  function handleLaunchClick(event: MouseEvent<HTMLAnchorElement>) {
    // A modified click (new window, background tab, ...) is left to the browser.
    // It gives us no window to keep, so that launch is never closed by us
    if (
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();

    // Opened by script on purpose: only a tab that a script opened can be
    // closed by one again, which is what lets a "ui.done" message close it
    const appWindow = window.open(launchUrl.href, "_blank");

    rememberLaunchedApp(
      appWindow,
      appClosesOnDone(appList, defaultApp, query.launch_url)
    );
  }

  if (isEmbeddedView) {
    return (
      <div className="flex items-center gap-2">
        <Button
          className="text-white bg-blue-500 hover:bg-blue-600"
          disabled={validationErrors.length > 0}
          onClick={() => switchActivePage("/embedded")}
        >
          View embedded {appName}
        </Button>
        {validationErrors.length > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <CircleAlert className="text-red-700" />
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Invalid app launch URL
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <CopyButton link={launchUrl.href} title="Copy app launch link" />

      {/* The href keeps the usual link affordances (middle click, "open in new
          tab", copy); an ordinary click goes through window.open() instead, see
          handleLaunchClick. "noopener"/"noreferrer" are intentionally omitted
          either way: an app launched in a new tab needs window.opener to reach
          this launcher via SMART Web Messaging. Messages are only accepted from
          configured app origins. */}
      <a
        href={launchUrl.href}
        target="_blank"
        onClick={handleLaunchClick}
        className={`${
          validationErrors.length > 0 ? "pointer-events-none" : ""
        }`}
      >
        <Button
          className="text-white bg-blue-500 hover:bg-blue-600"
          disabled={validationErrors.length > 0}
        >
          Launch {appName} <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </a>
      {validationErrors.length > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <CircleAlert className="text-red-700" />
          </TooltipTrigger>
          <TooltipContent side="bottom">Invalid app launch URL</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

export default LaunchButton;
