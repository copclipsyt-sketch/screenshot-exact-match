import { queryOptions } from "@tanstack/react-query";

import { getAdminData } from "@/lib/admin.functions";

export const adminQuery = queryOptions({ queryKey: ["admin"], queryFn: () => getAdminData() });
export type AdminData = Awaited<ReturnType<typeof getAdminData>>;
