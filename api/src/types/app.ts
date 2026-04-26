import type { AuthContext } from "./license.ts";

export type AppRouteVars = {
  reqId: string;
  license: AuthContext;
};
