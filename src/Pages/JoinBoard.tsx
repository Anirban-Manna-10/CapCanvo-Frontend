import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { SignInButton, useAuth } from "@clerk/clerk-react";
import { Alert, Box, Button, Paper, Stack, Typography } from "@mui/material";
import LinkOffOutlinedIcon from "@mui/icons-material/LinkOffOutlined";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { BoardService } from "../Services/BoardService";
import PageLoader from "../compoenents/PageLoader";
import { FONT_UI, LIGHT_TOKENS, extractApiError } from "../theme/tokens";

export default function JoinBoard() {
  const { shareToken = "" } = useParams();
  const { isLoaded, isSignedIn } = useAuth();
  const navigate = useNavigate();

  const [apiError, setApiError] = useState<string | null>(null);
  const token = shareToken.trim();
  const error = !token ? "This invite link is missing a share token." : apiError;

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !token) return;

    let cancelled = false;

    BoardService.joinBoard(token)
      .then((res) => {
        if (cancelled) return;
        navigate(`/board/${res.data.id}`, { replace: true });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 404) {
          setApiError("This invite link is invalid or has expired.");
        } else if (status === 400) {
          setApiError("Invalid invite link.");
        } else {
          setApiError(extractApiError(err, "Couldn't join this board. Please try again."));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, token, navigate]);

  if (!isLoaded || (isSignedIn && !error)) {
    return (
      <PageLoader
        message={!isLoaded ? "Checking your session…" : "Joining board…"}
        subtext={!isLoaded ? "One moment please" : "Verifying your invite link"}
      />
    );
  }

  return (
    <Box
      sx={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: LIGHT_TOKENS.canvas,
        backgroundImage: `radial-gradient(${LIGHT_TOKENS.hairline} 1px, transparent 1px)`,
        backgroundSize: "24px 24px",
        p: 2,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          maxWidth: 420,
          width: "100%",
          p: { xs: 3, sm: 4 },
          borderRadius: "18px",
          border: `1px solid ${LIGHT_TOKENS.hairline}`,
          bgcolor: LIGHT_TOKENS.surface,
          textAlign: "center",
        }}
      >
        {!isSignedIn ? (
          <Stack spacing={2.5} sx={{ alignItems: "center" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "14px",
                bgcolor: LIGHT_TOKENS.brandSoft,
                color: LIGHT_TOKENS.brand,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LockOpenOutlinedIcon />
            </Box>
            <Box>
              <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 20, color: LIGHT_TOKENS.ink }}>
                Sign in to join board
              </Typography>
              <Typography sx={{ fontFamily: FONT_UI, fontSize: 14, color: LIGHT_TOKENS.slate, mt: 0.75 }}>
                You've been invited to collaborate on a CapCanvo board. Sign in to accept the invite.
              </Typography>
            </Box>
            <SignInButton mode="modal">
              <Button
                fullWidth
                variant="contained"
                sx={{
                  textTransform: "none",
                  fontFamily: FONT_UI,
                  fontWeight: 600,
                  borderRadius: "10px",
                  py: 1.2,
                  bgcolor: LIGHT_TOKENS.brand,
                  boxShadow: "none",
                  "&:hover": { bgcolor: LIGHT_TOKENS.brandHover, boxShadow: "none" },
                }}
              >
                Sign in to continue
              </Button>
            </SignInButton>
            <Button
              size="small"
              onClick={() => navigate("/")}
              sx={{ textTransform: "none", fontFamily: FONT_UI, color: LIGHT_TOKENS.slate }}
            >
              Back to home
            </Button>
          </Stack>
        ) : (
          <Stack spacing={2.5} sx={{ alignItems: "center" }}>
            <Box
              sx={{
                width: 48,
                height: 48,
                borderRadius: "14px",
                bgcolor: "rgba(214, 48, 75, 0.1)",
                color: "#D6304B",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LinkOffOutlinedIcon />
            </Box>
            <Box>
              <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 19, color: LIGHT_TOKENS.ink }}>
                Couldn't join board
              </Typography>
              <Alert severity="error" sx={{ mt: 1.5, textAlign: "left", fontFamily: FONT_UI }}>
                {error}
              </Alert>
            </Box>
            <Button
              fullWidth
              variant="contained"
              startIcon={<ArrowBackIcon fontSize="small" />}
              onClick={() => navigate("/dashboard", { replace: true })}
              sx={{
                textTransform: "none",
                fontFamily: FONT_UI,
                fontWeight: 600,
                borderRadius: "10px",
                py: 1.1,
                bgcolor: LIGHT_TOKENS.brand,
                boxShadow: "none",
                "&:hover": { bgcolor: LIGHT_TOKENS.brandHover, boxShadow: "none" },
              }}
            >
              Go to Dashboard
            </Button>
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
