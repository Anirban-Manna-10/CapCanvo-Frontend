import { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Stack,
  Typography,
  Box,
} from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import { BoardService } from "../Services/BoardService";
import type { Board, BoardType } from "../types/board.types";
import { FONT_UI, LIGHT_TOKENS, extractApiError } from "../theme/tokens";

const TITLE_MAX_LENGTH = 50;

interface CreateBoardModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (board: Board) => void;
}

const VISIBILITY_OPTIONS: {
  value: BoardType;
  label: string;
  description: string;
  icon: typeof LockOutlinedIcon;
}[] = [
  {
    value: "Private",
    label: "Private",
    description: "Only invited members or link holders can access",
    icon: LockOutlinedIcon,
  },
  {
    value: "Public",
    label: "Public",
    description: "Any signed-in user can discover and view",
    icon: PublicOutlinedIcon,
  },
];

export default function CreateBoardModal({ open, onClose, onCreated }: CreateBoardModalProps) {
  const [title, setTitle] = useState("");
  const [boardType, setBoardType] = useState<BoardType>("Private");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const trimmedLength = title.trim().length;
  const isTooLong = title.length > TITLE_MAX_LENGTH;
  const isEmpty = trimmedLength === 0;

  const handleClose = () => {
    if (submitting) return;
    setTitle("");
    setBoardType("Private");
    setError(null);
    onClose();
  };

  const handleSubmit = () => {
    if (isEmpty || isTooLong) return;

    setSubmitting(true);
    setError(null);

    BoardService.createBoard({ title: title.trim(), type: boardType })
      .then((res) => {
        if (res.data) {
          onCreated(res.data);
          setTitle("");
          setBoardType("Private");
          onClose();
        } else {
          setError("Couldn't create the board. Please try again.");
        }
      })
      .catch((err) => {
        console.error("Failed to create board:", err);
        setError(extractApiError(err, "Couldn't create the board. Please try again."));
      })
      .finally(() => {
        setSubmitting(false);
      });
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontFamily: FONT_UI, fontWeight: 600 }}>Create a new board</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <TextField
            autoFocus
            fullWidth
            label="Board title"
            placeholder="e.g. Q3 Architecture Diagram"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={isTooLong || !!error}
            helperText={
              error
                ? error
                : isTooLong
                ? `Title must be ${TITLE_MAX_LENGTH} characters or fewer`
                : `${title.length}/${TITLE_MAX_LENGTH}`
            }
            disabled={submitting}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isEmpty && !isTooLong) handleSubmit();
            }}
          />

          <Box>
            <Typography sx={{ fontFamily: FONT_UI, fontSize: 13, fontWeight: 600, mb: 1 }}>
              Visibility
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              {VISIBILITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = boardType === opt.value;
                return (
                  <Box
                    key={opt.value}
                    role="button"
                    tabIndex={0}
                    onClick={() => !submitting && setBoardType(opt.value)}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && !submitting) {
                        e.preventDefault();
                        setBoardType(opt.value);
                      }
                    }}
                    sx={{
                      flex: 1,
                      p: 1.5,
                      borderRadius: "12px",
                      cursor: submitting ? "default" : "pointer",
                      border: `1.5px solid ${selected ? LIGHT_TOKENS.brand : "divider"}`,
                      bgcolor: selected ? LIGHT_TOKENS.brandSoft : "transparent",
                      transition: "all .15s ease",
                      "&:hover": submitting ? undefined : { borderColor: LIGHT_TOKENS.brand },
                    }}
                  >
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                      <Icon
                        fontSize="small"
                        sx={{ color: selected ? LIGHT_TOKENS.brand : "text.secondary" }}
                      />
                      <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 14 }}>
                        {opt.label}
                      </Typography>
                    </Stack>
                    <Typography sx={{ fontFamily: FONT_UI, fontSize: 12, color: "text.secondary" }}>
                      {opt.description}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} disabled={submitting} sx={{ textTransform: "none", fontFamily: FONT_UI }}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={isEmpty || isTooLong || submitting}
          sx={{
            textTransform: "none",
            fontFamily: FONT_UI,
            fontWeight: 600,
            bgcolor: LIGHT_TOKENS.brand,
            boxShadow: "none",
            "&:hover": { bgcolor: LIGHT_TOKENS.brandHover, boxShadow: "none" },
          }}
        >
          {submitting ? "Creating..." : "Create board"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
