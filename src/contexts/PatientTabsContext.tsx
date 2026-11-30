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

import { createContext, ReactNode, useState } from "react";

export const PATIENT_TABS = {
  profile: "profile",
  encounters: "encounters",
  conditions: "conditions",
  medicationRequests: "medicationRequests",
  medicationStatements: "medicationStatements",
  allergies: "allergies",
  procedures: "procedures",
  immunisations: "immunisations",
  observations: "observations",
  documentReferences: "documentReferences",
} as const;

export type PatientTab = (typeof PATIENT_TABS)[keyof typeof PATIENT_TABS];

interface PatientTabsContextType {
  activeTab: PatientTab;
  setActiveTab: (tab: PatientTab) => unknown;
}

export const PatientTabsContext = createContext<PatientTabsContextType>({
  activeTab: PATIENT_TABS.profile,
  setActiveTab: () => void 0,
});

/**
 * Holds the selected tab of the patient summary so that it can be changed from
 * outside the patient summary page, i.e. when a launched SMART app reports back
 * via SMART Web Messaging.
 */
const PatientTabsContextProvider = ({ children }: { children: ReactNode }) => {
  const [activeTab, setActiveTab] = useState<PatientTab>(PATIENT_TABS.profile);

  return (
    <PatientTabsContext.Provider value={{ activeTab, setActiveTab }}>
      {children}
    </PatientTabsContext.Provider>
  );
};

export default PatientTabsContextProvider;
