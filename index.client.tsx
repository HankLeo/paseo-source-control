import type { PluginClientContext } from "@getpaseo/plugin/client";
import { DiffPanel } from "./client/Diff";
import { bindDiffTab } from "./client/diffTab";
import { Panel } from "./client/Panel";
import { PluginSettings } from "./client/Settings";

export default function contribute(client: PluginClientContext) {
  client.addSettingsScreen({ id: "diff", title: "Source Control", icon: "Settings", Component: PluginSettings });
  client.addWorkspacePanel({
    id: "source-control",
    title: "Source Control",
    icon: "GitGraph",
    locations: ["explorer", "workspace"],
    Component: Panel,
  });
  // A plugin's tab keeps its registered title; the current file and compared version are named in its toolbar.
  client.addWorkspacePanel({ id: "diff", title: "Git Diff", icon: "FileDiff", Component: DiffPanel });
  client.addCommandCenterItem({
    id: "open-source-control",
    title: "Source Control: open panel",
    icon: "GitGraph",
    keywords: ["git", "scm", "commit", "changes", "graph"],
    context: "workspace",
    onSelect({ openPanel }) {
      openPanel("source-control");
    },
  });
  return bindDiffTab((workspaceId) => client.openPanel("diff", { workspaceId, location: "workspace" }));
}
