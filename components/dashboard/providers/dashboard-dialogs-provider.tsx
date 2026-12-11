"use client";

import { createContext, useContext } from "react";

interface DashboardDialogsContextValue {
  openNewAsset: () => void;
  openImportPositions: () => void;
  openBrokerImport: () => void;
  openNewPortfolioRecord: () => void;
}

const DashboardDialogsContext = createContext<DashboardDialogsContextValue>({
  openNewAsset: () => {},
  openImportPositions: () => {},
  openBrokerImport: () => {},
  openNewPortfolioRecord: () => {},
});

export function DashboardDialogsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardDialogsContext.Provider
      value={{
        openNewAsset: () => {},
        openImportPositions: () => {},
        openBrokerImport: () => {},
        openNewPortfolioRecord: () => {},
      }}
    >
      {children}
    </DashboardDialogsContext.Provider>
  );
}

export function useDashboardDialogs() {
  return useContext(DashboardDialogsContext);
}
