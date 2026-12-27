import { useState, useEffect, useMemo, type MouseEvent, type JSX } from "react";
import { UserButton, useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { useTheme, ThemeProvider, createTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import {
  Box,
  Stack,
  Typography,
  Button,
  IconButton,
  Tooltip,
  AppBar,
  Toolbar,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  TextField,
  InputAdornment,
  Chip,
  Card,
  CardActionArea,
  CardContent,
  Menu,
  MenuItem,
  Tabs,
  Tab,
  ToggleButtonGroup,
  ToggleButton,
  Select,
  FormControl,
  Skeleton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  CircularProgress,
} from "@mui/material";
import {
  Search,
  DarkModeOutlined,
  LightModeOutlined,
  ChevronLeft,
  ChevronRight,
  DashboardOutlined,
  WidgetsOutlined,
  PublicOutlined,
  LockOutlined,
  SettingsOutlined,
  Add,
  MoreVert,
  ViewModuleOutlined,
  ViewListOutlined,
  SwapVert,
  EditOutlined,
  FileCopyOutlined,
  ShareOutlined,
  CropSquareOutlined,
  AccountTreeOutlined,
  LightbulbOutlined,
  GridOnOutlined,
  DeleteOutlined,
  Menu as MenuIcon,
  LinkOutlined,
} from "@mui/icons-material";
import { UserService } from "../Services/UserService";
import { BoardService } from "../Services/BoardService";
import type { Board, BoardType } from "../types/board.types";
import CreateBoardModal from "../compoenents/CreateBoardModal";
import ShareBoardModal from "../compoenents/ShareBoardModal";
import {
  DARK_TOKENS,
  FONT_MONO,
  FONT_UI,
  LIGHT_TOKENS,
  RAIL,
  extractApiError,
  formatRelativeTime,
  presenceColorFor,
} from "../theme/tokens";

type NavKey = "boards" | "public" | "templates" | "trash";
type BoardFilter = "All" | BoardType;

const NAV_ITEMS: { key: NavKey; label: string; icon: JSX.Element }[] = [
  { key: "boards", label: "My Boards", icon: <DashboardOutlined fontSize="small" /> },
  { key: "public", label: "Public Boards", icon: <PublicOutlined fontSize="small" /> },
  { key: "templates", label: "Templates", icon: <WidgetsOutlined fontSize="small" /> },
  { key: "trash", label: "Trash", icon: <DeleteOutlined fontSize="small" /> },
];

const QUICK_START = [
  { key: "blank", label: "Blank canvas", icon: <CropSquareOutlined fontSize="small" /> },
  { key: "flow", label: "Flowchart", icon: <AccountTreeOutlined fontSize="small" /> },
  { key: "brainstorm", label: "Brainstorm", icon: <LightbulbOutlined fontSize="small" /> },
  { key: "wireframe", label: "Wireframe", icon: <GridOnOutlined fontSize="small" /> },
];

export default function Dashboard() {
  const { user } = useUser();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));

  const [synced, setSynced] = useState(false);
  const [loadingBoards, setLoadingBoards] = useState(true);
  const [boards, setBoards] = useState<Board[]>([]);

  const [loadingPublic, setLoadingPublic] = useState(false);
  const [publicBoards, setPublicBoards] = useState<Board[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinInput, setJoinInput] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    message: string;
    severity: "success" | "error" | "info";
  } | null>(null);

  const [railOpen, setRailOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const tokens = darkMode ? DARK_TOKENS : LIGHT_TOKENS;

  const dashboardTheme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: darkMode ? "dark" : "light",
          primary: { main: darkMode ? DARK_TOKENS.brand : LIGHT_TOKENS.brand },
          background: {
            default: darkMode ? DARK_TOKENS.canvas : LIGHT_TOKENS.canvas,
            paper: darkMode ? DARK_TOKENS.surface : LIGHT_TOKENS.surface,
          },
          text: {
            primary: darkMode ? DARK_TOKENS.ink : LIGHT_TOKENS.ink,
            secondary: darkMode ? DARK_TOKENS.slate : LIGHT_TOKENS.slate,
          },
          divider: darkMode ? DARK_TOKENS.hairline : LIGHT_TOKENS.hairline,
        },
        typography: { fontFamily: FONT_UI },
      }),
    [darkMode]
  );

  const [activeNav, setActiveNav] = useState<NavKey>("boards");
  const [typeFilter, setTypeFilter] = useState<BoardFilter>("All");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "name">("recent");
  const [view, setView] = useState<"grid" | "list">("grid");

  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
  const [menuBoard, setMenuBoard] = useState<Board | null>(null);

  const [renameTarget, setRenameTarget] = useState<Board | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Board | null>(null);
  const [shareTarget, setShareTarget] = useState<Board | null>(null);

  useEffect(() => {
    if (!user) return;
    UserService.syncUser({
      email: user.emailAddresses[0]?.emailAddress ?? "",
      displayName: user.firstName ?? "",
      avatarUrl: user.imageUrl,
    })
      .then(() => setSynced(true))
      .catch((error) => {
        console.error("Error syncing user:", error);
        setFeedback({ message: "Failed to sync your account. Please refresh.", severity: "error" });
      });
  }, [user]);

  // Fetch My Boards with optional type filter
  useEffect(() => {
    if (!synced || activeNav !== "boards") return;
    let cancelled = false;

    BoardService.getBoards(typeFilter === "All" ? undefined : typeFilter)
      .then((res) => {
        if (!cancelled) setBoards(res.data);
      })
      .catch((error) => {
        console.error("Failed to load boards:", error);
        if (!cancelled) {
          setFeedback({ message: "Couldn't load your boards. Please refresh.", severity: "error" });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingBoards(false);
      });

    return () => {
      cancelled = true;
    };
  }, [synced, activeNav, typeFilter]);

  // Fetch Public Boards when Public Boards tab is active
  useEffect(() => {
    if (!synced || activeNav !== "public") return;
    let cancelled = false;

    BoardService.getPublicBoards()
      .then((res) => {
        if (!cancelled) setPublicBoards(res.data);
      })
      .catch((error) => {
        console.error("Failed to load public boards:", error);
        if (!cancelled) {
          setFeedback({ message: "Couldn't load public boards.", severity: "error" });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPublic(false);
      });

    return () => {
      cancelled = true;
    };
  }, [synced, activeNav]);

  const handleBoardCreated = (board: Board) => {
    setBoards((prev) => [board, ...prev]);
    navigate(`/board/${board.id}`);
  };

  const handleBoardUpdated = (updated: Board) => {
    setBoards((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setPublicBoards((prev) => {
      const exists = prev.some((b) => b.id === updated.id);
      if (updated.type === "Public") {
        return exists ? prev.map((b) => (b.id === updated.id ? updated : b)) : [updated, ...prev];
      }
      return prev.filter((b) => b.id !== updated.id);
    });
    if (shareTarget?.id === updated.id) setShareTarget(updated);
  };

  const handleLeftBoard = (boardId: string) => {
    setBoards((prev) => prev.filter((b) => b.id !== boardId));
  };

  const handleJoinWithCode = async () => {
    const raw = joinInput.trim();
    if (!raw || joining) return;

    // Accept either a full URL (.../join/<token>) or a raw token
    const token = raw.includes("/join/") ? raw.split("/join/").pop()?.split(/[?#]/)[0] ?? "" : raw;
    if (!token) {
      setJoinError("Please enter a valid invite link or share token.");
      return;
    }

    setJoining(true);
    setJoinError(null);
    try {
      const res = await BoardService.joinBoard(token);
      setJoinOpen(false);
      setJoinInput("");
      navigate(`/board/${res.data.id}`);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        setJoinError("Invalid or expired invite link.");
      } else {
        setJoinError(extractApiError(err, "Couldn't join board. Please check the link."));
      }
    } finally {
      setJoining(false);
    }
  };

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const activeList = activeNav === "public" ? publicBoards : boards;
  const activeLoading = activeNav === "public" ? loadingPublic : loadingBoards;

  const mostRecentBoard = useMemo(() => {
    if (boards.length === 0) return undefined;
    return [...boards].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )[0];
  }, [boards]);

  const visibleBoards = useMemo(() => {
    let list = activeList;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.ownerName?.toLowerCase().includes(q)
      );
    }
    if (sortBy === "name") {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    }
    return list;
  }, [activeList, query, sortBy]);

  const openCardMenu = (e: MouseEvent<HTMLElement>, board: Board) => {
    e.stopPropagation();
    setMenuAnchor(e.currentTarget);
    setMenuBoard(board);
  };
  const closeCardMenu = () => {
    setMenuAnchor(null);
    setMenuBoard(null);
  };

  const handleRenameOpen = () => {
    if (menuBoard) {
      setRenameTarget(menuBoard);
      setRenameValue(menuBoard.title);
    }
    closeCardMenu();
  };
  const handleRenameConfirm = () => {
    if (!renameTarget) return;
    setBoards((prev) =>
      prev.map((b) => (b.id === renameTarget.id ? { ...b, title: renameValue.trim() || b.title } : b))
    );
    setRenameTarget(null);
    setFeedback({ message: "Board renamed.", severity: "success" });
  };

  const handleDuplicate = () => {
    if (!menuBoard) return;
    const copy: Board = {
      ...menuBoard,
      id: `local-${Date.now()}`,
      title: `${menuBoard.title} copy`,
    };
    setBoards((prev) => [copy, ...prev]);
    setFeedback({ message: "Board duplicated locally.", severity: "info" });
    closeCardMenu();
  };

  const handleDeleteOpen = () => {
    if (menuBoard) setDeleteTarget(menuBoard);
    closeCardMenu();
  };
  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    setBoards((prev) => prev.filter((b) => b.id !== deleteTarget.id));
    setDeleteTarget(null);
    setFeedback({ message: "Board deleted.", severity: "success" });
  };

  const handleShareOpen = () => {
    if (menuBoard) setShareTarget(menuBoard);
    closeCardMenu();
  };

  const railWidth = isMobile ? 240 : railOpen ? 232 : 76;

  const drawerContent = (
    <Stack sx={{ height: "100%" }}>
      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          px: railOpen || isMobile ? 2.5 : 0,
          py: 3,
          alignItems: "center",
          justifyContent: railOpen || isMobile ? "flex-start" : "center",
        }}
      >
        <Box
          sx={{
            width: 30,
            height: 30,
            borderRadius: "8px",
            bgcolor: tokens.brand,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Typography sx={{ color: "#fff", fontWeight: 700, fontFamily: FONT_UI, fontSize: 15 }}>
            C
          </Typography>
        </Box>
        {(railOpen || isMobile) && (
          <Typography sx={{ color: "#fff", fontWeight: 600, fontFamily: FONT_UI, fontSize: 16 }}>
            CapCanvo
          </Typography>
        )}
      </Stack>

      <List sx={{ px: railOpen || isMobile ? 1.5 : 1, flexGrow: 1 }}>
        {NAV_ITEMS.map((item) => (
          <ListItemButton
            key={item.key}
            selected={activeNav === item.key}
            onClick={() => {
              if (item.key === "boards") setLoadingBoards(true);
              if (item.key === "public") setLoadingPublic(true);
              setActiveNav(item.key);
              if (isMobile) setMobileNavOpen(false);
            }}
            sx={{
              borderRadius: "8px",
              mb: 0.5,
              color: RAIL.text,
              justifyContent: railOpen || isMobile ? "flex-start" : "center",
              px: railOpen || isMobile ? 1.5 : 0,
              borderLeft: activeNav === item.key ? `3px solid ${tokens.brand}` : "3px solid transparent",
              "&.Mui-selected": { bgcolor: RAIL.hover, color: "#fff" },
              "&:hover": { bgcolor: RAIL.hover },
            }}
          >
            <ListItemIcon sx={{ minWidth: 0, mr: railOpen || isMobile ? 1.5 : 0, color: "inherit" }}>
              {item.icon}
            </ListItemIcon>
            {(railOpen || isMobile) && (
              <ListItemText
                primary={item.label}
                slotProps={{ primary: { sx: { fontFamily: FONT_UI, fontSize: 14, fontWeight: 500 } } }}
              />
            )}
          </ListItemButton>
        ))}
      </List>

      <Box sx={{ p: railOpen || isMobile ? 1.5 : 1 }}>
        <ListItemButton
          sx={{
            borderRadius: "8px",
            color: RAIL.text,
            justifyContent: railOpen || isMobile ? "flex-start" : "center",
            px: railOpen || isMobile ? 1.5 : 0,
            "&:hover": { bgcolor: RAIL.hover },
          }}
        >
          <ListItemIcon sx={{ minWidth: 0, mr: railOpen || isMobile ? 1.5 : 0, color: "inherit" }}>
            <SettingsOutlined fontSize="small" />
          </ListItemIcon>
          {(railOpen || isMobile) && (
            <ListItemText primary="Settings" slotProps={{ primary: { sx: { fontFamily: FONT_UI, fontSize: 14 } } }} />
          )}
        </ListItemButton>
      </Box>

      {!isMobile && (
        <>
          <Divider sx={{ borderColor: "rgba(255,255,255,0.08)" }} />
          <Stack sx={{ py: 1.5, alignItems: "center" }}>
            <IconButton size="small" onClick={() => setRailOpen((o) => !o)} sx={{ color: RAIL.text }}>
              {railOpen ? <ChevronLeft fontSize="small" /> : <ChevronRight fontSize="small" />}
            </IconButton>
          </Stack>
        </>
      )}
    </Stack>
  );

  const navTitle = NAV_ITEMS.find((n) => n.key === activeNav)?.label ?? "Boards";

  const renderBoardBadges = (board: Board) => (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.75, flexWrap: "wrap", gap: 0.5 }}>
      <Chip
        size="small"
        icon={
          board.type === "Public" ? (
            <PublicOutlined sx={{ fontSize: "13px !important" }} />
          ) : (
            <LockOutlined sx={{ fontSize: "13px !important" }} />
          )
        }
        label={board.type}
        variant="outlined"
        sx={{
          height: 20,
          fontSize: 11,
          fontFamily: FONT_UI,
          borderColor: tokens.hairline,
          color: board.type === "Public" ? "#1CA890" : tokens.slate,
        }}
      />
      <Chip
        size="small"
        label={board.currentUserRole}
        sx={{
          height: 20,
          fontSize: 11,
          fontFamily: FONT_UI,
          fontWeight: 500,
          bgcolor: board.currentUserRole === "Owner" ? tokens.brandSoft : "transparent",
          color: board.currentUserRole === "Owner" ? tokens.brand : tokens.slate,
          border: board.currentUserRole === "Owner" ? "none" : `1px solid ${tokens.hairline}`,
        }}
      />
    </Stack>
  );

  return (
    <ThemeProvider theme={dashboardTheme}>
      <Box sx={{ display: "flex", minHeight: "100dvh", bgcolor: tokens.canvas, fontFamily: FONT_UI }}>
        {/* ---------- Nav rail (responsive) ---------- */}
        <Drawer
          variant={isMobile ? "temporary" : "permanent"}
          open={isMobile ? mobileNavOpen : true}
          onClose={() => setMobileNavOpen(false)}
          sx={{
            width: isMobile ? 0 : railWidth,
            flexShrink: 0,
            transition: theme.transitions.create("width", { duration: theme.transitions.duration.shortest }),
            "& .MuiDrawer-paper": {
              width: railWidth,
              boxSizing: "border-box",
              bgcolor: RAIL.bg,
              borderRight: "none",
              overflowX: "hidden",
              transition: theme.transitions.create("width", { duration: theme.transitions.duration.shortest }),
            },
          }}
        >
          {drawerContent}
        </Drawer>

        {/* ---------- Main ---------- */}
        <Box component="main" sx={{ flexGrow: 1, minWidth: 0 }}>
          <AppBar
            position="sticky"
            elevation={0}
            sx={{ bgcolor: tokens.surface, color: tokens.ink, borderBottom: `1px solid ${tokens.hairline}` }}
          >
            <Toolbar
              disableGutters
              sx={{ minHeight: 64, px: { xs: 2, md: 3 }, display: "flex", justifyContent: "space-between" }}
            >
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                {isMobile && (
                  <IconButton edge="start" onClick={() => setMobileNavOpen(true)} sx={{ color: tokens.ink }}>
                    <MenuIcon />
                  </IconButton>
                )}
                <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 17 }}>
                  {navTitle}
                </Typography>
              </Stack>

              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Tooltip title="Join board with invite link">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<LinkOutlined fontSize="small" />}
                    onClick={() => {
                      setJoinError(null);
                      setJoinOpen(true);
                    }}
                    sx={{
                      textTransform: "none",
                      fontFamily: FONT_UI,
                      fontWeight: 500,
                      borderRadius: "8px",
                      borderColor: tokens.hairline,
                      color: tokens.ink,
                      display: { xs: "none", sm: "inline-flex" },
                    }}
                  >
                    Join with link
                  </Button>
                </Tooltip>
                <Tooltip title={darkMode ? "Switch to light mode" : "Switch to dark mode"}>
                  <IconButton onClick={() => setDarkMode((d) => !d)}>
                    {darkMode ? <LightModeOutlined /> : <DarkModeOutlined />}
                  </IconButton>
                </Tooltip>
                <Divider orientation="vertical" flexItem sx={{ mx: 0.5, borderColor: tokens.hairline }} />
                <UserButton />
              </Stack>
            </Toolbar>
          </AppBar>

          <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1200, mx: "auto" }}>
            {(activeNav === "boards" || activeNav === "public") && (
              <Stack spacing={3.5}>
                {activeNav === "boards" ? (
                  <>
                    <Box>
                      <Typography sx={{ color: tokens.slate, fontFamily: FONT_UI, fontSize: 14 }}>{greeting}</Typography>
                      <Stack
                        direction="row"
                        sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2 }}
                      >
                        <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: { xs: 24, md: 28 }, color: tokens.ink }}>
                          {user?.firstName ?? "there"}
                        </Typography>
                        <Stack direction="row" spacing={1}>
                          <Button
                            variant="outlined"
                            startIcon={<LinkOutlined />}
                            onClick={() => {
                              setJoinError(null);
                              setJoinOpen(true);
                            }}
                            sx={{
                              display: { xs: "inline-flex", sm: "none" },
                              textTransform: "none",
                              fontFamily: FONT_UI,
                              borderRadius: "10px",
                              borderColor: tokens.hairline,
                              color: tokens.ink,
                            }}
                          >
                            Join
                          </Button>
                          <Button
                            variant="contained"
                            startIcon={<Add />}
                            onClick={() => setModalOpen(true)}
                            sx={{
                              bgcolor: tokens.brand,
                              textTransform: "none",
                              fontFamily: FONT_UI,
                              fontWeight: 600,
                              borderRadius: "10px",
                              px: 2.5,
                              boxShadow: "none",
                              "&:hover": { bgcolor: tokens.brandHover, boxShadow: "none" },
                            }}
                          >
                            Create board
                          </Button>
                        </Stack>
                      </Stack>
                      <Typography sx={{ color: tokens.slate, fontFamily: FONT_UI, fontSize: 14, mt: 0.5 }}>
                        {loadingBoards ? "Loading your boards…" : `${boards.length} board${boards.length === 1 ? "" : "s"}`}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
                      {QUICK_START.map((t) => (
                        <Chip
                          key={t.key}
                          icon={t.icon}
                          label={t.label}
                          onClick={() => setModalOpen(true)}
                          variant="outlined"
                          sx={{
                            fontFamily: FONT_UI,
                            borderColor: tokens.hairline,
                            color: tokens.ink,
                            bgcolor: tokens.surface,
                            py: 2.4,
                            px: 0.5,
                            "& .MuiChip-icon": { color: tokens.brand },
                            "&:hover": { borderColor: tokens.brand, bgcolor: tokens.brandSoft },
                          }}
                        />
                      ))}
                    </Stack>

                    {!loadingBoards && typeFilter === "All" && !query && mostRecentBoard && (
                      <Card variant="outlined" sx={{ borderColor: tokens.hairline, borderRadius: "14px", overflow: "hidden" }}>
                        <CardActionArea
                          onClick={() => navigate(`/board/${mostRecentBoard.id}`)}
                          sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: "stretch" }}
                        >
                          <Box
                            sx={{
                              width: { xs: "100%", sm: 200 },
                              height: { xs: 72, sm: "auto" },
                              flexShrink: 0,
                              backgroundImage: `radial-gradient(${tokens.hairline} 1px, transparent 1px)`,
                              backgroundSize: "14px 14px",
                              backgroundColor: tokens.surface,
                              borderTop: `4px solid ${presenceColorFor(mostRecentBoard.id)}`,
                            }}
                          />
                          <CardContent sx={{ flexGrow: 1, width: "100%" }}>
                            <Typography sx={{ color: tokens.slate, fontFamily: FONT_UI, fontSize: 13 }}>
                              Continue editing
                            </Typography>
                            <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 19, color: tokens.ink, mt: 0.5 }}>
                              {mostRecentBoard.title}
                            </Typography>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mt: 1 }}>
                              <Typography sx={{ fontFamily: FONT_MONO, fontSize: 12, color: tokens.slate }}>
                                {formatRelativeTime(mostRecentBoard.updatedAt)}
                              </Typography>
                              <Chip
                                size="small"
                                label={mostRecentBoard.type}
                                variant="outlined"
                                sx={{ height: 20, fontSize: 11, fontFamily: FONT_UI, borderColor: tokens.hairline }}
                              />
                            </Stack>
                          </CardContent>
                        </CardActionArea>
                      </Card>
                    )}
                  </>
                ) : (
                  <Box>
                    <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: { xs: 22, md: 26 }, color: tokens.ink }}>
                      Discover Public Boards
                    </Typography>
                    <Typography sx={{ color: tokens.slate, fontFamily: FONT_UI, fontSize: 14, mt: 0.5 }}>
                      Browse boards shared publicly by the CapCanvo community.
                    </Typography>
                  </Box>
                )}

                {/* Filter + Search + Sort + View Controls */}
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
                  {activeNav === "boards" && (
                    <Tabs
                      value={typeFilter}
                      onChange={(_, v: BoardFilter) => {
                        setLoadingBoards(true);
                        setTypeFilter(v);
                      }}
                      sx={{
                        minHeight: 0,
                        "& .MuiTab-root": {
                          minHeight: 0,
                          textTransform: "none",
                          fontFamily: FONT_UI,
                          fontWeight: 600,
                          fontSize: 14,
                          px: 1.5,
                        },
                        "& .MuiTabs-indicator": { bgcolor: tokens.brand },
                      }}
                    >
                      <Tab value="All" label="All" />
                      <Tab value="Private" label="Private" />
                      <Tab value="Public" label="Public" />
                    </Tabs>
                  )}

                  <Box sx={{ flexGrow: 1 }} />

                  <TextField
                    size="small"
                    placeholder="Search boards"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Search fontSize="small" sx={{ color: tokens.slate }} />
                          </InputAdornment>
                        ),
                      },
                    }}
                    sx={{
                      width: { xs: "100%", sm: 220 },
                      "& .MuiOutlinedInput-root": { borderRadius: "10px", fontFamily: FONT_UI, bgcolor: tokens.surface },
                    }}
                  />
                  <FormControl size="small">
                    <Select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as "recent" | "name")}
                      renderValue={(value) => (
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                          <SwapVert fontSize="small" sx={{ color: tokens.slate }} />
                          <Typography sx={{ fontFamily: FONT_UI, fontSize: 13 }}>
                            {value === "recent" ? "Last edited" : "Name (A–Z)"}
                          </Typography>
                        </Stack>
                      )}
                      sx={{
                        borderRadius: "10px",
                        fontFamily: FONT_UI,
                        bgcolor: tokens.surface,
                        minWidth: 155,
                        "& .MuiSelect-select": { display: "flex", alignItems: "center", py: 0.9 },
                      }}
                    >
                      <MenuItem value="recent">Last edited</MenuItem>
                      <MenuItem value="name">Name (A–Z)</MenuItem>
                    </Select>
                  </FormControl>

                  <ToggleButtonGroup
                    value={view}
                    exclusive
                    onChange={(_, v: "grid" | "list" | null) => v && setView(v)}
                    size="small"
                    sx={{
                      bgcolor: tokens.surface,
                      "& .MuiToggleButton-root": { border: `1px solid ${tokens.hairline}` },
                      "& .Mui-selected": { bgcolor: `${tokens.brandSoft} !important`, color: `${tokens.brand} !important` },
                    }}
                  >
                    <ToggleButton value="grid">
                      <ViewModuleOutlined fontSize="small" />
                    </ToggleButton>
                    <ToggleButton value="list">
                      <ViewListOutlined fontSize="small" />
                    </ToggleButton>
                  </ToggleButtonGroup>
                </Stack>

                {activeLoading ? (
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: view === "grid" ? "repeat(auto-fill, minmax(220px, 1fr))" : "1fr",
                      gap: 2,
                    }}
                  >
                    {Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} variant="rounded" height={view === "grid" ? 165 : 64} sx={{ borderRadius: "12px" }} />
                    ))}
                  </Box>
                ) : visibleBoards.length === 0 ? (
                  <Stack
                    spacing={1.5}
                    sx={{ py: 8, alignItems: "center", border: `1px dashed ${tokens.hairline}`, borderRadius: "14px", px: 2, textAlign: "center" }}
                  >
                    {activeNav === "public" ? (
                      <PublicOutlined sx={{ fontSize: 36, color: tokens.slate }} />
                    ) : (
                      <DashboardOutlined sx={{ fontSize: 36, color: tokens.slate }} />
                    )}
                    <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, color: tokens.ink }}>
                      {query
                        ? "No boards match your search"
                        : activeNav === "public"
                        ? "No public boards available yet"
                        : typeFilter !== "All"
                        ? `No ${typeFilter.toLowerCase()} boards yet`
                        : "This is where your boards will live"}
                    </Typography>
                    <Typography sx={{ fontFamily: FONT_UI, color: tokens.slate, fontSize: 14 }}>
                      {query
                        ? "Try a different name."
                        : activeNav === "public"
                        ? "Public boards shared by users will appear here."
                        : "Start one to begin sketching with your team."}
                    </Typography>
                    {!query && activeNav === "boards" && (
                      <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={() => setModalOpen(true)}
                        sx={{
                          bgcolor: tokens.brand,
                          textTransform: "none",
                          fontFamily: FONT_UI,
                          boxShadow: "none",
                          "&:hover": { bgcolor: tokens.brandHover, boxShadow: "none" },
                        }}
                      >
                        Create board
                      </Button>
                    )}
                  </Stack>
                ) : view === "grid" ? (
                  <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 2 }}>
                    {visibleBoards.map((board) => (
                      <Card
                        key={board.id}
                        variant="outlined"
                        sx={{
                          borderColor: tokens.hairline,
                          borderRadius: "12px",
                          overflow: "hidden",
                          transition: "box-shadow .15s ease",
                          "&:hover": { boxShadow: "0 4px 16px rgba(20,22,30,0.08)" },
                        }}
                      >
                        <CardActionArea onClick={() => navigate(`/board/${board.id}`)}>
                          <Box
                            sx={{
                              height: 90,
                              backgroundImage: `radial-gradient(${tokens.hairline} 1px, transparent 1px)`,
                              backgroundSize: "12px 12px",
                              backgroundColor: tokens.canvas,
                              borderTop: `4px solid ${presenceColorFor(board.id)}`,
                            }}
                          />
                        </CardActionArea>
                        <CardContent sx={{ pb: "12px !important" }}>
                          <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start", justifyContent: "space-between" }}>
                            <Box sx={{ minWidth: 0, cursor: "pointer", flex: 1 }} onClick={() => navigate(`/board/${board.id}`)}>
                              <Typography noWrap sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 14.5, color: tokens.ink }}>
                                {board.title}
                              </Typography>
                              <Typography noWrap sx={{ fontFamily: FONT_MONO, fontSize: 11.5, color: tokens.slate, mt: 0.3 }}>
                                {activeNav === "public" && board.ownerName
                                  ? `By ${board.ownerName} · `
                                  : ""}
                                {formatRelativeTime(board.updatedAt)}
                              </Typography>
                              {renderBoardBadges(board)}
                            </Box>
                            {activeNav === "boards" && (
                              <IconButton size="small" onClick={(e) => openCardMenu(e, board)}>
                                <MoreVert fontSize="small" />
                              </IconButton>
                            )}
                          </Stack>
                        </CardContent>
                      </Card>
                    ))}
                  </Box>
                ) : (
                  <Stack spacing={1}>
                    {visibleBoards.map((board) => (
                      <Card key={board.id} variant="outlined" sx={{ borderColor: tokens.hairline, borderRadius: "10px" }}>
                        <Stack direction="row" sx={{ pr: 1, alignItems: "center", justifyContent: "space-between" }}>
                          <CardActionArea
                            onClick={() => navigate(`/board/${board.id}`)}
                            sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.2, flexGrow: 1, minWidth: 0 }}
                          >
                            <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: presenceColorFor(board.id), flexShrink: 0 }} />
                            <Typography noWrap sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 14, color: tokens.ink }}>
                              {board.title}
                            </Typography>
                            <Chip
                              size="small"
                              label={board.type}
                              variant="outlined"
                              sx={{ height: 20, fontSize: 11, fontFamily: FONT_UI, borderColor: tokens.hairline, display: { xs: "none", sm: "inline-flex" } }}
                            />
                            <Chip
                              size="small"
                              label={board.currentUserRole}
                              sx={{ height: 20, fontSize: 11, fontFamily: FONT_UI, display: { xs: "none", sm: "inline-flex" } }}
                            />
                            <Typography sx={{ fontFamily: FONT_MONO, fontSize: 11.5, color: tokens.slate, ml: "auto", mr: 1, flexShrink: 0 }}>
                              {formatRelativeTime(board.updatedAt)}
                            </Typography>
                          </CardActionArea>
                          {activeNav === "boards" && (
                            <IconButton size="small" onClick={(e) => openCardMenu(e, board)}>
                              <MoreVert fontSize="small" />
                            </IconButton>
                          )}
                        </Stack>
                      </Card>
                    ))}
                  </Stack>
                )}
              </Stack>
            )}

            {activeNav === "templates" && (
              <Stack spacing={3}>
                <Box>
                  <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 22, color: tokens.ink }}>
                    Start from a template
                  </Typography>
                  <Typography sx={{ fontFamily: FONT_UI, color: tokens.slate, fontSize: 14, mt: 0.5 }}>
                    A full gallery is on the way — for now, jump in with one of these.
                  </Typography>
                </Box>
                <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 2 }}>
                  {QUICK_START.map((t) => (
                    <Card key={t.key} variant="outlined" sx={{ borderColor: tokens.hairline, borderRadius: "12px" }}>
                      <CardActionArea onClick={() => setModalOpen(true)} sx={{ p: 2.5 }}>
                        <Box sx={{ color: tokens.brand, mb: 1.5 }}>{t.icon}</Box>
                        <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 14.5, color: tokens.ink }}>
                          {t.label}
                        </Typography>
                      </CardActionArea>
                    </Card>
                  ))}
                </Box>
              </Stack>
            )}

            {activeNav === "trash" && (
              <Stack spacing={1.5} sx={{ py: 10, alignItems: "center", border: `1px dashed ${tokens.hairline}`, borderRadius: "14px" }}>
                <DeleteOutlined sx={{ fontSize: 36, color: tokens.slate }} />
                <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, color: tokens.ink }}>
                  Trash is empty
                </Typography>
                <Typography sx={{ fontFamily: FONT_UI, color: tokens.slate, fontSize: 14, textAlign: "center", maxWidth: 320 }}>
                  Deleted boards stay here for 30 days before they're gone for good.
                </Typography>
              </Stack>
            )}
          </Box>
        </Box>

        {/* ---------- Card menu ---------- */}
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={closeCardMenu}>
          <MenuItem onClick={handleShareOpen}>
            <ListItemIcon>
              <ShareOutlined fontSize="small" />
            </ListItemIcon>
            Share &amp; Members
          </MenuItem>
          {menuBoard?.currentUserRole === "Owner" && (
            <MenuItem onClick={handleRenameOpen}>
              <ListItemIcon>
                <EditOutlined fontSize="small" />
              </ListItemIcon>
              Rename
            </MenuItem>
          )}
          <MenuItem onClick={handleDuplicate}>
            <ListItemIcon>
              <FileCopyOutlined fontSize="small" />
            </ListItemIcon>
            Duplicate
          </MenuItem>
          {menuBoard?.currentUserRole === "Owner" && [
            <Divider key="div" />,
            <MenuItem key="del" onClick={handleDeleteOpen} sx={{ color: "error.main" }}>
              <ListItemIcon>
                <DeleteOutlined fontSize="small" sx={{ color: "error.main" }} />
              </ListItemIcon>
              Delete
            </MenuItem>,
          ]}
        </Menu>

        {/* ---------- Rename dialog ---------- */}
        <Dialog open={Boolean(renameTarget)} onClose={() => setRenameTarget(null)} fullWidth maxWidth="xs">
          <DialogTitle sx={{ fontFamily: FONT_UI, fontWeight: 600 }}>Rename board</DialogTitle>
          <DialogContent>
            <TextField autoFocus fullWidth margin="dense" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setRenameTarget(null)} sx={{ textTransform: "none", fontFamily: FONT_UI }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleRenameConfirm}
              sx={{ textTransform: "none", fontFamily: FONT_UI, bgcolor: tokens.brand, boxShadow: "none", "&:hover": { bgcolor: tokens.brandHover, boxShadow: "none" } }}
            >
              Save
            </Button>
          </DialogActions>
        </Dialog>

        {/* ---------- Delete dialog ---------- */}
        <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} fullWidth maxWidth="xs">
          <DialogTitle sx={{ fontFamily: FONT_UI, fontWeight: 600 }}>Delete "{deleteTarget?.title}"?</DialogTitle>
          <DialogContent>
            <Typography sx={{ fontFamily: FONT_UI, color: tokens.slate, fontSize: 14 }}>
              This can't be undone once it's wired to the backend.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteTarget(null)} sx={{ textTransform: "none", fontFamily: FONT_UI }}>
              Cancel
            </Button>
            <Button variant="contained" color="error" onClick={handleDeleteConfirm} sx={{ textTransform: "none", fontFamily: FONT_UI, boxShadow: "none" }}>
              Delete
            </Button>
          </DialogActions>
        </Dialog>

        {/* ---------- Join with link dialog ---------- */}
        <Dialog open={joinOpen} onClose={() => !joining && setJoinOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle sx={{ fontFamily: FONT_UI, fontWeight: 600 }}>Join a board</DialogTitle>
          <DialogContent>
            <Typography sx={{ fontFamily: FONT_UI, fontSize: 13.5, color: tokens.slate, mb: 1.5 }}>
              Paste an invite link or share token to join an existing board.
            </Typography>
            <TextField
              autoFocus
              fullWidth
              size="small"
              placeholder="https://.../join/abc123 or abc123"
              value={joinInput}
              onChange={(e) => {
                setJoinInput(e.target.value);
                if (joinError) setJoinError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleJoinWithCode();
              }}
              disabled={joining}
            />
            {joinError && (
              <Alert severity="error" sx={{ mt: 1.5, fontFamily: FONT_UI, fontSize: 12.5 }}>
                {joinError}
              </Alert>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setJoinOpen(false)} disabled={joining} sx={{ textTransform: "none", fontFamily: FONT_UI }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleJoinWithCode}
              disabled={!joinInput.trim() || joining}
              startIcon={joining ? <CircularProgress size={14} color="inherit" /> : undefined}
              sx={{
                textTransform: "none",
                fontFamily: FONT_UI,
                fontWeight: 600,
                bgcolor: tokens.brand,
                boxShadow: "none",
                "&:hover": { bgcolor: tokens.brandHover, boxShadow: "none" },
              }}
            >
              {joining ? "Joining..." : "Join board"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* ---------- Full Share & Members Modal ---------- */}
        <ShareBoardModal
          open={Boolean(shareTarget)}
          board={shareTarget}
          onClose={() => setShareTarget(null)}
          onBoardUpdated={handleBoardUpdated}
          onLeftBoard={handleLeftBoard}
          onNotify={(message, severity) => setFeedback({ message, severity })}
        />

        <CreateBoardModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={handleBoardCreated} />

        <Snackbar open={Boolean(feedback)} autoHideDuration={4000} onClose={() => setFeedback(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
          <Alert severity={feedback?.severity ?? "info"} onClose={() => setFeedback(null)} variant="filled" sx={{ fontFamily: FONT_UI }}>
            {feedback?.message}
          </Alert>
        </Snackbar>
      </Box>
    </ThemeProvider>
  );
}
