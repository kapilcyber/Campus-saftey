import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { AppRoutes } from "@/routes";

export default function App() {
  const hydrateUser = useAuthStore((s) => s.hydrateUser);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const unsub = useAuthStore.persist.onFinishHydration(() => {
      hydrateUser().finally(() => setReady(true));
    });
    if (useAuthStore.persist.hasHydrated()) {
      hydrateUser().finally(() => setReady(true));
    }
    return unsub;
  }, [hydrateUser]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        Loading…
      </div>
    );
  }

  return <AppRoutes />;
}
