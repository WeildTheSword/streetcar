import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

/** Loads `load()` whenever the screen comes into focus; exposes a pull-to-refresh handle. */
export function useLoad(load) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const run = useCallback(async () => {
    setLoading(true);
    try {
      setData(await load());
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      run();
    }, [run]),
  );

  return { data, error, loading, reload: run };
}
