import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Folder, File, ArrowUp, Loader2, HardDrive, ShieldAlert } from "lucide-react";
import { InterfaceText } from "@/components/InterfaceText";

interface FileSystemEntry {
  name: string;
  path: string;
  isDirectory: boolean;
}

interface FileSystemResponse {
  path: string;
  parent: FileSystemEntry | null;
  files: FileSystemEntry[];
}

interface PathBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (path: string) => void;
  initialPath?: string;
  title?: string;
  extensions?: string[]; // Optional filter for file extensions
}

export function PathBrowser({
  isOpen,
  onClose,
  onSelect,
  initialPath,
  title = "Select File",
  extensions,
}: PathBrowserProps) {
  const [currentPath, setCurrentPath] = useState("/");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);

  // Initialize path when dialog opens
  useEffect(() => {
    if (isOpen) {
      let pathToShow = initialPath || "/";
      if (initialPath) {
        const isWindows = initialPath.includes("\\");
        const separator = isWindows ? "\\" : "/";
        const parts = initialPath.split(separator);
        const lastPart = parts[parts.length - 1];

        // Heuristic: if last part has a dot, assume it's a file and show parent directory.
        if (lastPart?.includes(".")) {
          parts.pop();
          pathToShow = parts.join(separator);
        }

        // Handle root path cases
        if (!pathToShow || (isWindows && pathToShow.endsWith(":"))) {
          pathToShow = isWindows ? `${parts[0] || "C:"}\\` : "/";
        }
      }

      setCurrentPath(pathToShow);
      if (initialPath) setSelectedPath(initialPath);
    }
  }, [isOpen, initialPath]);

  const { data, isLoading, error, refetch } = useQuery<FileSystemResponse>({
    queryKey: ["filesystem", currentPath],
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/system/filesystem?path=${encodeURIComponent(currentPath)}`
      );
      return res.json();
    },
    enabled: isOpen,
    retry: false,
  });

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
    setSelectedPath(null);
  };

  const handleSelect = (path: string, isDirectory: boolean) => {
    if (isDirectory) {
      handleNavigate(path);
    } else {
      setSelectedPath(path);
    }
  };

  const handleConfirm = () => {
    if (selectedPath) {
      onSelect(selectedPath);
      onClose();
    }
  };

  const handleManualPath = (e: React.FormEvent) => {
    e.preventDefault();
    refetch();
  };

  // Filter files if extensions provided
  const filteredFiles = data?.files?.filter((file: FileSystemEntry) => {
    if (file.isDirectory) return true;
    if (!extensions || extensions.length === 0) return true;
    return extensions.some((ext) => file.name.endsWith(ext));
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            <InterfaceText source={title} />
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleManualPath} className="flex gap-2 my-2">
          <Input
            value={currentPath}
            onChange={(e) => setCurrentPath(e.target.value)}
            className="flex-1 font-mono text-sm"
            placeholder="/path/to/directory"
            data-i18n-placeholder={"/path/to/directory"}
          />
          <Button type="submit" variant="secondary" size="sm">
            <InterfaceText source={"interface.go_41d0c56b"} />
          </Button>
        </form>

        <div className="flex-1 min-h-0 border rounded-md bg-background">
          <ScrollArea className="h-[400px]">
            {isLoading ? (
              <div className="flex items-center justify-center h-full p-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : error ? (
              <div className="text-destructive p-8 text-center flex flex-col items-center gap-2">
                <ShieldAlert className="h-8 w-8" />
                <p>
                  <InterfaceText source={"interface.failed_to_access_directory_8c646530"} />
                </p>
                <Button variant="outline" size="sm" onClick={() => setCurrentPath("/")}>
                  <InterfaceText source={"interface.go_to_root_4ebc54c8"} />
                </Button>
              </div>
            ) : (
              <div className="p-1">
                {data?.parent && (
                  <button
                    type="button"
                    className="flex items-center gap-2 p-2 w-full text-start hover:bg-accent rounded-sm cursor-pointer select-none"
                    onClick={() => data.parent && handleNavigate(data.parent.path)}
                  >
                    <ArrowUp className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">..</span>
                  </button>
                )}
                {filteredFiles?.map((file: FileSystemEntry) => (
                  <button
                    type="button"
                    key={file.name}
                    className={`flex items-center gap-2 p-2 w-full text-start rounded-sm cursor-pointer select-none ${
                      selectedPath === file.path
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-accent"
                    }`}
                    onClick={() => handleSelect(file.path, file.isDirectory)}
                  >
                    {file.isDirectory ? (
                      <Folder
                        className={`h-4 w-4 ${selectedPath === file.path ? "text-primary-foreground" : "text-blue-500"}`}
                      />
                    ) : (
                      <File
                        className={`h-4 w-4 ${selectedPath === file.path ? "text-primary-foreground" : "text-gray-500"}`}
                      />
                    )}
                    <span className="text-sm truncate font-mono flex-1">{file.name}</span>
                  </button>
                ))}
                {filteredFiles?.length === 0 && (
                  <div className="text-muted-foreground text-sm p-8 text-center italic">
                    <InterfaceText source={"interface.no_files_found_49de8d15"} />
                  </div>
                )}
              </div>
            )}
          </ScrollArea>
        </div>

        <DialogFooter>
          <div className="flex justify-between w-full items-center pt-2">
            <div className="text-xs text-muted-foreground truncate max-w-[300px] font-mono me-2">
              {selectedPath || <InterfaceText source="interface.no_file_selected_d1f08ab1" />}
            </div>
            <div className="gap-2 flex">
              <Button type="button" variant="outline" onClick={onClose}>
                <InterfaceText source={"interface.cancel_35afca3b"} />
              </Button>
              <Button type="button" onClick={handleConfirm} disabled={!selectedPath}>
                <InterfaceText source={"interface.select_3e892b4d"} />
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
