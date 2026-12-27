import { useCallback, useEffect, useRef, useState, type JSX } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Stage, Layer, Line, Rect, Ellipse, Text } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import {
  Box,
  Alert,
  Typography,
  IconButton,
  Tooltip,
  Paper,
  Stack,
  Divider,
  Button,
  Chip,
  Snackbar,
  Avatar,
  AvatarGroup,
} from "@mui/material";
import { BoardService } from "../Services/BoardService";
import type { ActiveUser, Board as BoardType } from "../types/board.types";
import { useCanvasHub } from "../hooks/useCanvasHub";
import type { BoardElement, Point } from "../types/canvas.types";
import { useAuth } from "@clerk/clerk-react";
import CreateIcon from "@mui/icons-material/Create";
import TitleIcon from "@mui/icons-material/Title";
import NearMeIcon from "@mui/icons-material/NearMe";
import CropSquareIcon from "@mui/icons-material/CropSquare";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ShareIcon from "@mui/icons-material/Share";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import PageLoader from "../compoenents/PageLoader";
import ShareBoardModal from "../compoenents/ShareBoardModal";
import { FONT_UI, LIGHT_TOKENS, extractApiError } from "../theme/tokens";

type Tool = "pen" | "rectangle" | "ellipse" | "text" | "select";
type KonvaPointerEvent = KonvaEventObject<MouseEvent | TouchEvent>;
type KonvaDragEvent = KonvaEventObject<DragEvent>;

const tokens = LIGHT_TOKENS;

const STROKE_COLORS = ["#15171C", "#D6304B", "#4B4FE0", "#1CA890", "#E0982E"];
const STROKE_WIDTHS = [2, 4, 6];

const TOOLS: { key: Tool; label: string; icon: JSX.Element; shortcut: string }[] = [
  { key: "select", label: "Select", icon: <NearMeIcon fontSize="small" />, shortcut: "V" },
  { key: "pen", label: "Pen", icon: <CreateIcon fontSize="small" />, shortcut: "P" },
  { key: "rectangle", label: "Rectangle", icon: <CropSquareIcon fontSize="small" />, shortcut: "R" },
  { key: "ellipse", label: "Ellipse", icon: <RadioButtonUncheckedIcon fontSize="small" />, shortcut: "O" },
  { key: "text", label: "Text", icon: <TitleIcon fontSize="small" />, shortcut: "T" },
];

export default function Board() {
  const { boardId = "" } = useParams();
  const { userId } = useAuth();
  const navigate = useNavigate();

  const [board, setBoard] = useState<BoardType | null>(null);
  const [loadedBoardId, setLoadedBoardId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = Boolean(boardId) && loadedBoardId !== boardId && !error;

  const [elements, setElements] = useState<Record<string, BoardElement>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const currentStroke = useRef<BoardElement | null>(null);
  const isDrawing = useRef(false);
  const startPos = useRef<Point | null>(null);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight - 56,
  });

  const [activeTool, setActiveTool] = useState<Tool>("pen");
  const [strokeColor, setStrokeColor] = useState(tokens.ink);
  const [strokeWidthValue, setStrokeWidthValue] = useState(3);

  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [shareOpen, setShareOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    severity: "success" | "error" | "info";
  } | null>(null);

  const [textInput, setTextInput] = useState<{ x: number; y: number; value: string } | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const isReadOnly = board?.currentUserRole === "Viewer";
  const isOwner = board?.currentUserRole === "Owner";

  // --- Hub event handlers ---
  const handleElementAdded = useCallback((el: BoardElement) => {
    setElements((prev) => ({ ...prev, [el.id]: el }));
  }, []);

  const handleElementUpdated = useCallback((el: BoardElement) => {
    setElements((prev) => ({ ...prev, [el.id]: el }));
  }, []);

  const handleElementDeleted = useCallback((id: string) => {
    setElements((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const handleActiveUsers = useCallback((users: ActiveUser[]) => {
    setActiveUsers(users);
  }, []);

  const { sendAddElement, sendUpdateElement, sendDeleteElement } = useCanvasHub({
    boardId,
    onElementAdded: handleElementAdded,
    onElementUpdated: handleElementUpdated,
    onElementDeleted: handleElementDeleted,
    onActiveUsers: handleActiveUsers,
  });

  // Measure canvas container via ResizeObserver for accurate mobile/desktop sizing
  useEffect(() => {
    const container = stageContainerRef.current;
    const updateSize = () => {
      if (container) {
        setStageSize({
          width: container.clientWidth || window.innerWidth,
          height: container.clientHeight || window.innerHeight - 56,
        });
      } else {
        setStageSize({ width: window.innerWidth, height: window.innerHeight - 56 });
      }
    };

    updateSize();
    const observer = container ? new ResizeObserver(updateSize) : null;
    if (container && observer) observer.observe(container);

    const handleWindowBlur = () => {
      isDrawing.current = false;
      currentStroke.current = null;
    };

    window.addEventListener("resize", updateSize);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateSize);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [loading]);

  // load board
  useEffect(() => {
    if (!boardId) return;
    let cancelled = false;

    BoardService.getBoard(boardId)
      .then((res) => {
        if (cancelled) return;
        setError(null);
        setBoard(res.data);

        const initialElements: Record<string, BoardElement> = {};
        for (const el of res.data.elements ?? []) {
          initialElements[el.id] = el;
        }
        setElements(initialElements);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 403) {
          setError("You don't have access to this private board.");
        } else if (status === 404) {
          setError("This board could not be found.");
        } else {
          setError(extractApiError(err, "Couldn't load this board."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedBoardId(boardId);
      });

    return () => {
      cancelled = true;
    };
  }, [boardId]);

  // --- Text tool: fix focus-stealing race with Konva ---
  useEffect(() => {
    if (!textInput || isReadOnly) return;

    const focusTimer = setTimeout(() => {
      textInputRef.current?.focus();
    }, 0);

    function handleOutsidePointer(e: MouseEvent | TouchEvent) {
      if (textInputRef.current && !textInputRef.current.contains(e.target as Node)) {
        commitTextInput();
      }
    }
    document.addEventListener("mousedown", handleOutsidePointer);
    document.addEventListener("touchstart", handleOutsidePointer);

    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleOutsidePointer);
      document.removeEventListener("touchstart", handleOutsidePointer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textInput, isReadOnly]);

  useEffect(() => {
    if (isReadOnly) return;
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId && activeTool === "select") {
        if (document.activeElement?.tagName === "INPUT") return;

        setElements((prev) => {
          const next = { ...prev };
          delete next[selectedId];
          return next;
        });
        sendDeleteElement(selectedId);
        setSelectedId(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedId, activeTool, sendDeleteElement, isReadOnly]);

  // --- Tool shortcuts (V/P/R/O/T) ---
  useEffect(() => {
    if (isReadOnly) return;
    function handleShortcut(e: KeyboardEvent) {
      if (document.activeElement?.tagName === "INPUT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key.toLowerCase()) {
        case "v":
          setActiveTool("select");
          break;
        case "p":
          setActiveTool("pen");
          break;
        case "r":
          setActiveTool("rectangle");
          break;
        case "o":
          setActiveTool("ellipse");
          break;
        case "t":
          setActiveTool("text");
          break;
        default:
          break;
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [isReadOnly]);

  function commitTextInput() {
    if (isReadOnly) {
      setTextInput(null);
      return;
    }
    setTextInput((current) => {
      if (!current || !current.value.trim()) return null;

      const textElement: BoardElement = {
        id: crypto.randomUUID(),
        type: "Text",
        x: current.x,
        y: current.y,
        text: current.value,
        strokeColor: strokeColor,
        strokeWidth: 1,
        zIndex: Object.keys(elements).length,
        createdBy: userId ?? "unknown",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setElements((prev) => ({ ...prev, [textElement.id]: textElement }));
      sendAddElement(textElement);
      return null;
    });
  }

  function getPointerPos(stage: KonvaStage | null): Point | null {
    if (!stage) return null;
    const pos = stage.getPointerPosition();
    return pos ? { x: pos.x, y: pos.y } : null;
  }

  const handleStageActivate = (e: KonvaPointerEvent) => {
    if (isReadOnly) return;

    if (activeTool === "text") {
      const pos = getPointerPos(e.target.getStage());
      if (!pos) return;
      setTextInput({ x: pos.x, y: pos.y, value: "" });
      return;
    }

    if (activeTool === "select" && e.target === e.target.getStage()) {
      setSelectedId(null);
    }
  };

  const handlePointerDown = (e: KonvaPointerEvent) => {
    if (isReadOnly) return;
    if (activeTool === "text" || activeTool === "select") return;

    if ("evt" in e && e.evt && "preventDefault" in e.evt && e.evt.type.startsWith("touch")) {
      e.evt.preventDefault();
    }

    const pos = getPointerPos(e.target.getStage());
    if (!pos) return;
    isDrawing.current = true;
    startPos.current = pos;

    if (activeTool === "pen") {
      currentStroke.current = {
        id: crypto.randomUUID(),
        type: "Path",
        x: 0,
        y: 0,
        points: [{ x: pos.x, y: pos.y }],
        strokeColor: strokeColor,
        strokeWidth: strokeWidthValue,
        zIndex: Object.keys(elements).length,
        createdBy: userId ?? "unknown",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } else if (activeTool === "rectangle" || activeTool === "ellipse") {
      currentStroke.current = {
        id: crypto.randomUUID(),
        type: activeTool === "rectangle" ? "Rectangle" : "Ellipse",
        x: pos.x,
        y: pos.y,
        width: 0,
        height: 0,
        strokeColor: strokeColor,
        strokeWidth: strokeWidthValue,
        fillColor: "transparent",
        zIndex: Object.keys(elements).length,
        createdBy: userId ?? "unknown",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
  };

  const handlePointerMove = (e: KonvaPointerEvent) => {
    if (isReadOnly || !isDrawing.current || !currentStroke.current || !startPos.current) return;

    if ("evt" in e && e.evt && "preventDefault" in e.evt && e.evt.type.startsWith("touch")) {
      e.evt.preventDefault();
    }

    const pos = getPointerPos(e.target.getStage());
    if (!pos) return;

    if (activeTool === "pen") {
      currentStroke.current = {
        ...currentStroke.current,
        points: [...(currentStroke.current.points ?? []), { x: pos.x, y: pos.y }],
      };
    } else if (activeTool === "rectangle" || activeTool === "ellipse") {
      currentStroke.current = {
        ...currentStroke.current,
        x: Math.min(startPos.current.x, pos.x),
        y: Math.min(startPos.current.y, pos.y),
        width: Math.abs(pos.x - startPos.current.x),
        height: Math.abs(pos.y - startPos.current.y),
      };
    }

    const snapshot = currentStroke.current;
    setElements((prev) => ({ ...prev, [snapshot.id]: snapshot }));
  };

  const handlePointerUp = () => {
    if (!isDrawing.current || !currentStroke.current) {
      isDrawing.current = false;
      return;
    }
    isDrawing.current = false;

    const finished = currentStroke.current;
    currentStroke.current = null;
    startPos.current = null;

    const tooSmall =
      finished.type === "Path"
        ? (finished.points?.length ?? 0) < 2
        : (finished.width ?? 0) < 3 || (finished.height ?? 0) < 3;

    if (tooSmall) {
      setElements((prev) => {
        const next = { ...prev };
        delete next[finished.id];
        return next;
      });
      return;
    }

    sendAddElement(finished);
  };

  const handleMouseLeave = () => {
    if (isDrawing.current) {
      handlePointerUp();
    }
  };

  function pointsToFlatArray(points: Point[]) {
    return points.flatMap((p) => [p.x, p.y]);
  }

  function renderElement(el: BoardElement) {
    const isSelected = !isReadOnly && el.id === selectedId;
    const canSelect = !isReadOnly && activeTool === "select";

    const commonProps = {
      key: el.id,
      draggable: canSelect,
      onClick: () => {
        if (canSelect) setSelectedId(el.id);
      },
      onTap: () => {
        if (canSelect) setSelectedId(el.id);
      },
      onDragEnd: (e: KonvaDragEvent) => {
        if (isReadOnly) return;
        const updated = { ...el, x: e.target.x(), y: e.target.y(), updatedAt: new Date().toISOString() };
        setElements((prev) => ({ ...prev, [updated.id]: updated }));
        sendUpdateElement(updated);
      },
      stroke: isSelected ? tokens.brand : el.strokeColor,
      strokeWidth: isSelected ? el.strokeWidth + 1 : el.strokeWidth,
    };

    switch (el.type) {
      case "Path":
        return (
          <Line
            {...commonProps}
            points={pointsToFlatArray(el.points ?? [])}
            tension={0.4}
            lineCap="round"
            lineJoin="round"
            globalCompositeOperation="source-over"
          />
        );
      case "Rectangle":
        return (
          <Rect
            {...commonProps}
            x={el.x}
            y={el.y}
            width={el.width ?? 0}
            height={el.height ?? 0}
            fill={el.fillColor}
          />
        );
      case "Ellipse":
        return (
          <Ellipse
            {...commonProps}
            x={el.x}
            y={el.y}
            radiusX={(el.width ?? 0) / 2}
            radiusY={(el.height ?? 0) / 2}
            fill={el.fillColor}
          />
        );
      case "Text":
        return (
          <Text
            {...commonProps}
            x={el.x}
            y={el.y}
            text={el.text ?? ""}
            fill={isSelected ? tokens.brand : el.strokeColor}
            fontSize={16}
          />
        );
      default:
        return null;
    }
  }

  if (loading) {
    return <PageLoader message="Loading board…" subtext="Fetching canvas & collaborators" />;
  }

  if (error) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100dvh",
          bgcolor: tokens.canvas,
          p: 2,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: 3.5,
            maxWidth: 400,
            width: "100%",
            borderRadius: "16px",
            border: `1px solid ${tokens.hairline}`,
            textAlign: "center",
          }}
        >
          <Alert severity="error" sx={{ fontFamily: FONT_UI, mb: 2.5, textAlign: "left" }}>
            {error}
          </Alert>
          <Button
            variant="contained"
            startIcon={<ArrowBackIcon fontSize="small" />}
            onClick={() => navigate("/dashboard")}
            sx={{
              textTransform: "none",
              fontFamily: FONT_UI,
              fontWeight: 600,
              bgcolor: tokens.brand,
              boxShadow: "none",
              "&:hover": { bgcolor: tokens.brandHover, boxShadow: "none" },
            }}
          >
            Back to Dashboard
          </Button>
        </Paper>
      </Box>
    );
  }

  const cursorForTool: Record<Tool, string> = {
    select: "default",
    pen: "crosshair",
    rectangle: "crosshair",
    ellipse: "crosshair",
    text: "text",
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        overflow: "hidden",
        fontFamily: FONT_UI,
      }}
    >
      {/* Top Bar */}
      <Box
        sx={{
          height: 56,
          px: { xs: 1.5, sm: 2 },
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${tokens.hairline}`,
          bgcolor: tokens.surface,
          zIndex: 10,
          gap: 1,
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ minWidth: 0, alignItems: "center" }}>
          <Tooltip title="Back to dashboard">
            <IconButton size="small" onClick={() => navigate("/dashboard")}>
              <ArrowBackIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Divider orientation="vertical" flexItem sx={{ borderColor: tokens.hairline }} />
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography noWrap sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 15, color: tokens.ink }}>
                {board?.title ?? "Untitled board"}
              </Typography>
              {board && (
                <Chip
                  size="small"
                  icon={
                    board.type === "Public" ? (
                      <PublicOutlinedIcon sx={{ fontSize: "13px !important" }} />
                    ) : (
                      <LockOutlinedIcon sx={{ fontSize: "13px !important" }} />
                    )
                  }
                  label={board.type}
                  variant="outlined"
                  sx={{
                    height: 20,
                    fontSize: 11,
                    fontFamily: FONT_UI,
                    borderColor: tokens.hairline,
                    display: { xs: "none", sm: "inline-flex" },
                  }}
                />
              )}
            </Stack>
            <Tooltip
              title={
                activeUsers.length > 0
                  ? activeUsers.map((u) => u.userName).join(", ")
                  : "Connecting to live session…"
              }
            >
              <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.1 }}>
                {activeUsers.length > 0 ? (
                  <>
                    <AvatarGroup
                      max={3}
                      sx={{
                        "& .MuiAvatar-root": {
                          width: 18,
                          height: 18,
                          fontSize: 10,
                          borderColor: tokens.surface,
                          bgcolor: tokens.brand,
                        },
                      }}
                    >
                      {activeUsers.map((u) => (
                        <Avatar key={u.userId || u.connectionId} src={u.avatarUrl ?? undefined} alt={u.userName}>
                          {(u.userName || "?").charAt(0).toUpperCase()}
                        </Avatar>
                      ))}
                    </AvatarGroup>
                    <Typography noWrap sx={{ fontFamily: FONT_UI, fontSize: 11.5, color: tokens.slate }}>
                      {activeUsers.length <= 2
                        ? activeUsers.map((u) => u.userName).join(", ")
                        : `${activeUsers[0].userName} +${activeUsers.length - 1} online`}
                    </Typography>
                  </>
                ) : (
                  <>
                    <Box
                      sx={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        bgcolor: tokens.slate,
                        flexShrink: 0,
                      }}
                    />
                    <Typography sx={{ fontFamily: FONT_UI, fontSize: 11.5, color: tokens.slate }}>
                      Connecting…
                    </Typography>
                  </>
                )}
              </Stack>
            </Tooltip>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexShrink: 0 }}>
          {isReadOnly && (
            <Chip
              size="small"
              icon={<VisibilityOutlinedIcon sx={{ fontSize: "14px !important" }} />}
              label="View only"
              color="warning"
              variant="outlined"
              sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 12 }}
            />
          )}

          <Button
            size="small"
            variant={isOwner ? "contained" : "outlined"}
            startIcon={<ShareIcon fontSize="small" />}
            onClick={() => setShareOpen(true)}
            sx={{
              textTransform: "none",
              fontFamily: FONT_UI,
              fontWeight: 600,
              borderRadius: "8px",
              boxShadow: "none",
              ...(isOwner
                ? { bgcolor: tokens.brand, "&:hover": { bgcolor: tokens.brandHover, boxShadow: "none" } }
                : { borderColor: tokens.hairline, color: tokens.ink }),
            }}
          >
            {isOwner ? "Share" : "Members"}
          </Button>
        </Stack>
      </Box>

      {/* Canvas Area */}
      <Box
        ref={stageContainerRef}
        sx={{
          position: "relative",
          flex: 1,
          minHeight: 0,
          touchAction: "none",
          userSelect: "none",
        }}
      >
        <Stage
          width={stageSize.width}
          height={stageSize.height}
          style={{
            backgroundColor: tokens.canvas,
            backgroundImage: `radial-gradient(${tokens.hairline} 1px, transparent 1px)`,
            backgroundSize: "24px 24px",
            cursor: isReadOnly ? "default" : cursorForTool[activeTool],
            touchAction: "none",
          }}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onMouseLeave={handleMouseLeave}
          onClick={handleStageActivate}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
          onTap={handleStageActivate}
        >
          <Layer>{Object.values(elements).map(renderElement)}</Layer>
        </Stage>

        {/* Floating tool dock — vertical left on sm+, horizontal bottom on xs */}
        {!isReadOnly && (
          <Paper
            elevation={0}
            sx={{
              position: "absolute",
              top: { xs: "auto", sm: "50%" },
              bottom: { xs: 16, sm: "auto" },
              left: { xs: "50%", sm: 16 },
              transform: { xs: "translateX(-50%)", sm: "translateY(-50%)" },
              display: "flex",
              flexDirection: { xs: "row", sm: "column" },
              gap: 0.5,
              p: 0.75,
              borderRadius: "14px",
              border: `1px solid ${tokens.hairline}`,
              bgcolor: tokens.surface,
              zIndex: 5,
              boxShadow: "0 6px 20px rgba(20,22,30,0.08)",
            }}
          >
            {TOOLS.map((t) => (
              <Tooltip key={t.key} title={`${t.label} (${t.shortcut})`} placement="right">
                <IconButton
                  onClick={() => setActiveTool(t.key)}
                  size="small"
                  sx={{
                    p: 1,
                    borderRadius: "10px",
                    color: activeTool === t.key ? "#fff" : tokens.ink,
                    bgcolor: activeTool === t.key ? tokens.brand : "transparent",
                    "&:hover": { bgcolor: activeTool === t.key ? tokens.brandHover : tokens.brandSoft },
                  }}
                >
                  {t.icon}
                </IconButton>
              </Tooltip>
            ))}
          </Paper>
        )}

        {/* Contextual style panel — only relevant while drawing */}
        {!isReadOnly && activeTool !== "select" && (
          <Paper
            elevation={0}
            sx={{
              position: "absolute",
              top: { xs: 10, sm: 16 },
              right: { xs: 10, sm: 16 },
              p: { xs: 1, sm: 1.5 },
              borderRadius: "14px",
              border: `1px solid ${tokens.hairline}`,
              bgcolor: tokens.surface,
              zIndex: 5,
              minWidth: { xs: "auto", sm: 180 },
              boxShadow: "0 6px 20px rgba(20,22,30,0.08)",
            }}
          >
            <Typography
              sx={{
                fontFamily: FONT_UI,
                fontSize: 12,
                fontWeight: 600,
                color: tokens.slate,
                mb: 0.75,
                display: { xs: "none", sm: "block" },
              }}
            >
              Color
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mb: activeTool === "text" ? 0 : { xs: 1, sm: 2 } }}>
              {STROKE_COLORS.map((c) => (
                <Box
                  key={c}
                  onClick={() => setStrokeColor(c)}
                  sx={{
                    width: { xs: 20, sm: 24 },
                    height: { xs: 20, sm: 24 },
                    borderRadius: "50%",
                    bgcolor: c,
                    cursor: "pointer",
                    border: strokeColor === c ? `2px solid ${tokens.brand}` : "2px solid transparent",
                    outline: `1px solid ${tokens.hairline}`,
                    outlineOffset: "1px",
                  }}
                />
              ))}
            </Stack>

            {activeTool !== "text" && (
              <>
                <Typography
                  sx={{
                    fontFamily: FONT_UI,
                    fontSize: 12,
                    fontWeight: 600,
                    color: tokens.slate,
                    mb: 0.75,
                    display: { xs: "none", sm: "block" },
                  }}
                >
                  Stroke
                </Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  {STROKE_WIDTHS.map((w) => (
                    <Box
                      key={w}
                      onClick={() => setStrokeWidthValue(w)}
                      sx={{
                        width: { xs: 28, sm: 32 },
                        height: { xs: 28, sm: 32 },
                        borderRadius: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        bgcolor: strokeWidthValue === w ? tokens.brandSoft : "transparent",
                        border: `1px solid ${strokeWidthValue === w ? tokens.brand : tokens.hairline}`,
                      }}
                    >
                      <Box sx={{ width: w + 4, height: w + 4, borderRadius: "50%", bgcolor: tokens.ink }} />
                    </Box>
                  ))}
                </Stack>
              </>
            )}
          </Paper>
        )}

        {!isReadOnly && textInput && (
          <input
            ref={textInputRef}
            value={textInput.value}
            onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitTextInput();
              if (e.key === "Escape") setTextInput(null);
            }}
            style={{
              position: "absolute",
              left: Math.min(textInput.x, Math.max(16, stageSize.width - 180)),
              top: textInput.y,
              fontSize: 16,
              border: `1px solid ${tokens.brand}`,
              outline: "none",
              padding: "4px 6px",
              borderRadius: "6px",
              background: "white",
              zIndex: 20,
              color: "black",
            }}
          />
        )}
      </Box>

      {/* Share & Manage Members Modal */}
      <ShareBoardModal
        open={shareOpen}
        board={board}
        onClose={() => setShareOpen(false)}
        onBoardUpdated={(updated) => setBoard((prev) => (prev ? { ...prev, ...updated } : updated))}
        onLeftBoard={() => navigate("/dashboard", { replace: true })}
        onNotify={(message, severity) => setFeedback({ message, severity })}
      />

      <Snackbar
        open={Boolean(feedback)}
        autoHideDuration={3500}
        onClose={() => setFeedback(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={feedback?.severity ?? "info"} onClose={() => setFeedback(null)} variant="filled" sx={{ fontFamily: FONT_UI }}>
          {feedback?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
