import { useEffect } from "react";

import { useAuth } from "./useAuth";

export function useAuthInit() {
  const { refresh } = useAuth();

  useEffect(() => {
    void refresh();
  }, [refresh]);
}
