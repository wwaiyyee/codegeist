import api, { route } from "@forge/api";
import { identity } from "../integrations/releases";

export async function access(context: unknown, admin = false) {
  const {
    accountId: actor,
    extension: {
      project: { id: p },
    },
  } = identity.parse(context);
  const res = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/mypermissions?projectId=${p}&permissions=BROWSE_PROJECTS,ADMINISTER_PROJECTS`,
    );
  if (!res.ok) throw Error("Project unavailable");
  const permissions = (await res.json()).permissions;
  const reviewer = permissions?.ADMINISTER_PROJECTS?.havePermission === true;
  if (
    permissions?.BROWSE_PROJECTS?.havePermission !== true ||
    (admin && !reviewer)
  )
    throw Error("Project permission required");
  return { p, actor, reviewer };
}
