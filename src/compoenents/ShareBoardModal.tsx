import { useEffect, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CheckIcon from "@mui/icons-material/Check";
import RefreshIcon from "@mui/icons-material/Refresh";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import { BoardService } from "../Services/BoardService";
import type {
  AssignableBoardRole,
  Board,
  BoardMember,
  BoardType,
} from "../types/board.types";
import { FONT_MONO, FONT_UI, LIGHT_TOKENS, extractApiError } from "../theme/tokens";

interface ShareBoardModalProps {
  open: boolean;
  board: Board | null;
  onClose: () => void;
  onBoardUpdated?: (updated: Board) => void;
  onLeftBoard?: (boardId: string) => void;
  onNotify?: (message: string, severity: "success" | "error" | "info") => void;
}

export default function ShareBoardModal({
  open,
  board,
  onClose,
  onBoardUpdated,
  onLeftBoard,
  onNotify,
}: ShareBoardModalProps) {
  const { userId } = useAuth();

  const [boardOverride, setBoardOverride] = useState<Board | null>(null);
  const localBoard = board && boardOverride?.id === board.id ? boardOverride : board;

  const [members, setMembers] = useState<BoardMember[]>([]);
  const [loadedMembersBoardId, setLoadedMembersBoardId] = useState<string | null>(null);
  const [membersError, setMembersError] = useState<string | null>(null);
  const loadingMembers = Boolean(open && localBoard?.id && loadedMembersBoardId !== localBoard.id && !membersError);

  const [copied, setCopied] = useState(false);
  const [togglingType, setTogglingType] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<AssignableBoardRole>("Editor");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !localBoard?.id) return;
    let cancelled = false;
    const targetBoardId = localBoard.id;

    BoardService.getMembers(targetBoardId)
      .then((res) => {
        if (cancelled) return;
        setMembersError(null);
        setMembers(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setMembersError(extractApiError(err, "Couldn't load board members."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedMembersBoardId(targetBoardId);
      });

    return () => {
      cancelled = true;
    };
  }, [open, localBoard?.id]);

  if (!localBoard) return null;

  const isOwner = localBoard.currentUserRole === "Owner";
  const isPublic = localBoard.type === "Public";
  const shareLink = `${window.location.origin}/join/${localBoard.shareToken}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      onNotify?.("Invite link copied to clipboard.", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.("Couldn't copy the link.", "error");
    }
  };

  const handleToggleType = async () => {
    if (!isOwner || togglingType) return;
    const nextType: BoardType = isPublic ? "Private" : "Public";
    setTogglingType(true);
    try {
      const res = await BoardService.updateBoardType(localBoard.id, nextType);
      setBoardOverride(res.data);
      onBoardUpdated?.(res.data);
      onNotify?.(`Board is now ${nextType}.`, "success");
    } catch (err) {
      onNotify?.(extractApiError(err, "Failed to update board visibility."), "error");
    } finally {
      setTogglingType(false);
    }
  };

  const handleRegenerateCode = async () => {
    if (!isOwner || regenerating) return;
    setRegenerating(true);
    try {
      const res = await BoardService.regenerateShareCode(localBoard.id);
      const updated: Board = { ...localBoard, shareToken: res.data.shareToken };
      setBoardOverride(updated);
      onBoardUpdated?.(updated);
      onNotify?.("Invite link reset. Old links no longer work.", "info");
    } catch (err) {
      onNotify?.(extractApiError(err, "Failed to reset invite link."), "error");
    } finally {
      setRegenerating(false);
    }
  };

  const handleInvite = async () => {
    const email = inviteEmail.trim();
    if (!email || !isOwner || inviting) return;

    setInviting(true);
    setInviteError(null);
    try {
      const res = await BoardService.addMember(localBoard.id, { email, role: inviteRole });
      setMembers((prev) => [...prev, res.data]);
      setInviteEmail("");
      onNotify?.(`Invited ${res.data.userName || email} as ${inviteRole}.`, "success");
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        setInviteError("No registered CapCanvo account found for that email.");
      } else if (status === 409) {
        setInviteError("That user is already a member of this board.");
      } else if (status === 400) {
        setInviteError(extractApiError(err, "Please enter a valid email address."));
      } else {
        setInviteError(extractApiError(err, "Couldn't invite member."));
      }
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: BoardMember, newRole: AssignableBoardRole) => {
    if (!isOwner || member.role === "Owner" || member.role === newRole) return;
    setBusyMemberId(member.userId);
    try {
      const res = await BoardService.updateMemberRole(localBoard.id, member.userId, newRole);
      setMembers((prev) => prev.map((m) => (m.userId === member.userId ? res.data : m)));
      onNotify?.(`Updated ${member.userName}'s role to ${newRole}.`, "success");
    } catch (err) {
      onNotify?.(extractApiError(err, "Failed to update member role."), "error");
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRemoveOrLeave = async (member: BoardMember) => {
    const isSelf = member.userId === userId;
    if (!isOwner && !isSelf) return;

    setBusyMemberId(member.userId);
    try {
      await BoardService.removeMember(localBoard.id, member.userId);
      if (isSelf) {
        onNotify?.(`You left "${localBoard.title}".`, "info");
        onLeftBoard?.(localBoard.id);
        onClose();
      } else {
        setMembers((prev) => prev.filter((m) => m.userId !== member.userId));
        onNotify?.(`Removed ${member.userName} from the board.`, "success");
      }
    } catch (err) {
      onNotify?.(extractApiError(err, isSelf ? "Failed to leave board." : "Failed to remove member."), "error");
    } finally {
      setBusyMemberId(null);
    }
  };

  const currentMember = members.find((m) => m.userId === userId);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontFamily: FONT_UI, fontWeight: 600, pb: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Typography noWrap sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 18 }}>
            Share "{localBoard.title}"
          </Typography>
          <Chip
            size="small"
            icon={isPublic ? <PublicOutlinedIcon fontSize="small" /> : <LockOutlinedIcon fontSize="small" />}
            label={localBoard.type}
            color={isPublic ? "success" : "default"}
            variant="outlined"
            sx={{ fontFamily: FONT_UI, fontWeight: 500 }}
          />
        </Stack>
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 0.5 }}>
          {/* Visibility toggle */}
          <Box
            sx={{
              p: 1.5,
              borderRadius: "12px",
              border: "1px solid",
              borderColor: "divider",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
            }}
          >
            <Box>
              <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 14 }}>
                Public access
              </Typography>
              <Typography sx={{ fontFamily: FONT_UI, fontSize: 12.5, color: "text.secondary" }}>
                {isPublic
                  ? "Any signed-in user can discover and view this board."
                  : "Only invited members or people with the invite link can join."}
              </Typography>
            </Box>
            <Tooltip title={isOwner ? "Toggle board visibility" : "Only the board owner can change visibility"}>
              <span>
                <Switch
                  checked={isPublic}
                  onChange={handleToggleType}
                  disabled={!isOwner || togglingType}
                  color="primary"
                />
              </span>
            </Tooltip>
          </Box>

          {/* Share link */}
          <Box>
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
              <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 13 }}>
                Invite link
              </Typography>
              {isOwner && (
                <Button
                  size="small"
                  startIcon={regenerating ? <CircularProgress size={14} /> : <RefreshIcon fontSize="small" />}
                  onClick={handleRegenerateCode}
                  disabled={regenerating}
                  sx={{ textTransform: "none", fontFamily: FONT_UI, fontSize: 12 }}
                >
                  Reset Invite Link
                </Button>
              )}
            </Stack>
            <TextField
              fullWidth
              size="small"
              value={shareLink}
              slotProps={{
                input: {
                  readOnly: true,
                  sx: { fontFamily: FONT_MONO, fontSize: 12.5 },
                  endAdornment: (
                    <InputAdornment position="end">
                      <Button
                        size="small"
                        onClick={handleCopyLink}
                        startIcon={copied ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                        sx={{ textTransform: "none", fontFamily: FONT_UI, minWidth: 80 }}
                      >
                        {copied ? "Copied" : "Copy"}
                      </Button>
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>

          {/* Invite by email (Owner only) */}
          {isOwner && (
            <Box>
              <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 13, mb: 1 }}>
                Invite people
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="colleague@example.com"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => {
                    setInviteEmail(e.target.value);
                    if (inviteError) setInviteError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleInvite();
                  }}
                  disabled={inviting}
                />
                <FormControl size="small" sx={{ minWidth: 110 }}>
                  <Select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as AssignableBoardRole)}
                    disabled={inviting}
                    sx={{ fontFamily: FONT_UI, fontSize: 13.5 }}
                  >
                    <MenuItem value="Editor">Editor</MenuItem>
                    <MenuItem value="Viewer">Viewer</MenuItem>
                  </Select>
                </FormControl>
                <Button
                  variant="contained"
                  onClick={handleInvite}
                  disabled={!inviteEmail.trim() || inviting}
                  startIcon={inviting ? <CircularProgress size={14} color="inherit" /> : <PersonAddOutlinedIcon fontSize="small" />}
                  sx={{
                    textTransform: "none",
                    fontFamily: FONT_UI,
                    fontWeight: 600,
                    bgcolor: LIGHT_TOKENS.brand,
                    boxShadow: "none",
                    whiteSpace: "nowrap",
                    "&:hover": { bgcolor: LIGHT_TOKENS.brandHover, boxShadow: "none" },
                  }}
                >
                  Invite
                </Button>
              </Stack>
              {inviteError && (
                <Alert severity="error" sx={{ mt: 1, fontFamily: FONT_UI, fontSize: 12.5 }}>
                  {inviteError}
                </Alert>
              )}
            </Box>
          )}

          <Divider />

          {/* Members list */}
          <Box>
            <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 13, mb: 1.5 }}>
              Members {!loadingMembers && `(${members.length})`}
            </Typography>

            {loadingMembers ? (
              <Stack spacing={1.2}>
                {Array.from({ length: 2 }).map((_, i) => (
                  <Skeleton key={i} variant="rounded" height={46} sx={{ borderRadius: "10px" }} />
                ))}
              </Stack>
            ) : membersError ? (
              <Alert severity="error" sx={{ fontFamily: FONT_UI, fontSize: 13 }}>
                {membersError}
              </Alert>
            ) : members.length === 0 ? (
              <Typography sx={{ fontFamily: FONT_UI, fontSize: 13, color: "text.secondary" }}>
                No members yet.
              </Typography>
            ) : (
              <Stack spacing={1.25} sx={{ maxHeight: 240, overflowY: "auto", pr: 0.5 }}>
                {members.map((member) => {
                  const isMemberOwner = member.role === "Owner";
                  const isSelf = member.userId === userId;
                  const isBusy = busyMemberId === member.userId;

                  return (
                    <Stack
                      key={member.userId}
                      direction="row"
                      spacing={1.5}
                      sx={{ alignItems: "center", justifyContent: "space-between" }}
                    >
                      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0 }}>
                        <Avatar src={member.avatarUrl} alt={member.userName} sx={{ width: 34, height: 34 }}>
                          {(member.userName || member.email || "?").charAt(0).toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography noWrap sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 13.5 }}>
                            {member.userName} {isSelf && "(You)"}
                          </Typography>
                          <Typography noWrap sx={{ fontFamily: FONT_UI, fontSize: 12, color: "text.secondary" }}>
                            {member.email}
                          </Typography>
                        </Box>
                      </Stack>

                      <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexShrink: 0 }}>
                        {isMemberOwner ? (
                          <Chip
                            size="small"
                            label="Owner"
                            color="primary"
                            variant="outlined"
                            sx={{ fontFamily: FONT_UI, fontWeight: 600 }}
                          />
                        ) : isOwner ? (
                          <>
                            <FormControl size="small">
                              <Select
                                value={member.role}
                                onChange={(e) =>
                                  handleRoleChange(member, e.target.value as AssignableBoardRole)
                                }
                                disabled={isBusy}
                                sx={{ fontFamily: FONT_UI, fontSize: 12.5, height: 30 }}
                              >
                                <MenuItem value="Editor">Editor</MenuItem>
                                <MenuItem value="Viewer">Viewer</MenuItem>
                              </Select>
                            </FormControl>
                            <Tooltip title="Remove member">
                              <span>
                                <IconButton
                                  size="small"
                                  color="error"
                                  disabled={isBusy}
                                  onClick={() => handleRemoveOrLeave(member)}
                                >
                                  <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                          </>
                        ) : (
                          <Chip
                            size="small"
                            label={member.role}
                            variant="outlined"
                            sx={{ fontFamily: FONT_UI }}
                          />
                        )}
                      </Stack>
                    </Stack>
                  );
                })}
              </Stack>
            )}
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: "space-between" }}>
        <Box>
          {!isOwner && currentMember && (
            <Button
              color="error"
              startIcon={<ExitToAppIcon fontSize="small" />}
              disabled={busyMemberId === userId}
              onClick={() => handleRemoveOrLeave(currentMember)}
              sx={{ textTransform: "none", fontFamily: FONT_UI }}
            >
              Leave Board
            </Button>
          )}
        </Box>
        <Button onClick={onClose} sx={{ textTransform: "none", fontFamily: FONT_UI }}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
