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

/**
 * Keeps track of the browser tab this launcher opened an app in, so that a
 * "ui.done" SMART web message from that app can close it again.
 *
 * A tab can only be closed by script if a script opened it: a tab opened by a
 * plain target="_blank" link is refused with "Scripts may close only the
 * windows that were opened by them". That is why LaunchButton opens the app
 * with window.open() and hands the window over here.
 *
 * Module-level state on purpose - nothing renders this, and a re-render must
 * not lose the window. It survives navigation inside the launcher, and is lost
 * when the launcher itself is reloaded: an app whose window we no longer know
 * is simply left open.
 */

interface LaunchedApp {
  window: Window;
  closeOnDone: boolean;
}

let launchedApp: LaunchedApp | null = null;

/**
 * Remembers the tab an app was just launched into. A null window (e.g. the
 * browser blocked the popup) forgets the previous one.
 */
export function rememberLaunchedApp(
  appWindow: Window | null,
  closeOnDone: boolean
): void {
  launchedApp = appWindow ? { window: appWindow, closeOnDone } : null;
}

/**
 * Closes the launched app's tab, if there is one and its config asked for it.
 * Returns whether the tab was closed.
 */
export function closeLaunchedAppIfRequested(): boolean {
  if (!launchedApp?.closeOnDone) {
    return false;
  }

  const appWindow = launchedApp.window;
  launchedApp = null;

  // The user may have closed it already
  if (appWindow.closed) {
    return false;
  }

  appWindow.close();
  return true;
}
