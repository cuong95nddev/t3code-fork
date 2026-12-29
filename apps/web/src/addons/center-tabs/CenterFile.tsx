import { type ComponentProps, type ReactNode, Suspense } from "react";

import { openFileLinkFromChat, passFindToCode } from "~/components/files/FilePreviewDialog";
import { FileLinkOpenerContext } from "~/components/files/fileLinkOpener";
import { type ThreadWorkspace, useThreadFilesMutationId } from "~/hooks/useWorkspaceRevision";
import { lazyPanel } from "~/lib/lazyPanel";
import { type RightPanelSurface, useRightPanelStore } from "~/rightPanelStore";

const FilePreviewPanel = lazyPanel(() => import("~/components/files/FilePreviewPanel"));

/** The chat and its details card keep their place under the file, but must not be reached with Tab or a screen reader. */
const HIDE_CHAT =
  "[data-chat-canvas]:has(> [data-center-content]) > :not([data-center-content]) { visibility: hidden; }";

type FileProps = Pick<
  ComponentProps<typeof FilePreviewPanel>,
  | "threadRef"
  | "projectId"
  | "composerDraftTarget"
  | "keybindings"
  | "availableEditors"
  | "onAttachFile"
  | "onPendingChange"
>;

/** The content of the shown center tab, over the chat. */
export const CenterContent = ({ children }: { readonly children: ReactNode }) => (
  <div data-center-content className="absolute inset-0 z-10 flex min-h-0 flex-col bg-background">
    <style>{HIDE_CHAT}</style>
    {children}
  </div>
);

/** A file as the dialog over the chat shows it: Markdown rendered, no file tree of its own. */
export function CenterFile({
  surface,
  workspaceRoot,
  projectName,
  pending,
  workspace,
  filesHead,
  ...file
}: FileProps & {
  readonly surface: Extract<RightPanelSurface, { kind: "file" }>;
  readonly workspaceRoot: string | undefined;
  readonly projectName: string | null;
  readonly pending: boolean;
  readonly workspace: ThreadWorkspace;
  readonly filesHead: string | null;
}) {
  const { threadRef } = file;
  const workspaceMutationId = useThreadFilesMutationId(workspace.detailRef, filesHead);
  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(event) => passFindToCode(event, file.keybindings)}
    >
      <FileLinkOpenerContext value={openFileLinkFromChat}>
        <Suspense fallback={null}>
          <FilePreviewPanel
            {...file}
            {...(surface.attachment ? { attachment: surface.attachment } : {})}
            key={surface.attachment ? surface.id : "workspace"}
            dialog
            environmentId={threadRef.environmentId}
            cwd={workspaceRoot ?? ""}
            projectName={projectName ?? ""}
            openInShortcutEnabled
            relativePath={surface.relativePath}
            revealLine={surface.revealLine}
            revealRequestId={surface.revealRequestId}
            onOpenFile={(path, tabMode) =>
              useRightPanelStore.getState().openFile(threadRef, path, undefined, tabMode)
            }
            onNavigateFolder={(path) =>
              useRightPanelStore.getState().openFile(threadRef, path || ".")
            }
            folderTrail={undefined}
            selectedFilePending={pending}
            workspaceMutationId={workspaceMutationId}
          />
        </Suspense>
      </FileLinkOpenerContext>
    </div>
  );
}
