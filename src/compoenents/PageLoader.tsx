import { Box, CircularProgress, Stack, Typography } from "@mui/material";
import { keyframes } from "@mui/system";
import { FONT_UI, LIGHT_TOKENS } from "../theme/tokens";

const pulse = keyframes`
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.06); opacity: 0.85; }
`;

interface PageLoaderProps {
  message?: string;
  subtext?: string;
}

export default function PageLoader({
  message = "Loading workspace…",
  subtext = "Preparing your canvas",
}: PageLoaderProps) {
  return (
    <Box
      sx={{
        minHeight: "100dvh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: LIGHT_TOKENS.canvas,
        backgroundImage: `radial-gradient(${LIGHT_TOKENS.hairline} 1px, transparent 1px)`,
        backgroundSize: "24px 24px",
        px: 2,
      }}
    >
      <Stack
        spacing={2.5}
        sx={{
          alignItems: "center",
          textAlign: "center",
          bgcolor: LIGHT_TOKENS.surface,
          border: `1px solid ${LIGHT_TOKENS.hairline}`,
          borderRadius: "18px",
          px: 5,
          py: 4,
          boxShadow: "0 12px 32px rgba(21, 23, 28, 0.06)",
          maxWidth: 340,
          width: "100%",
        }}
      >
        <Box sx={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
          <CircularProgress
            size={56}
            thickness={3}
            sx={{ color: LIGHT_TOKENS.brand }}
          />
          <Box
            sx={{
              position: "absolute",
              width: 34,
              height: 34,
              borderRadius: "10px",
              bgcolor: LIGHT_TOKENS.brand,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              animation: `${pulse} 1.8s ease-in-out infinite`,
            }}
          >
            <Typography sx={{ color: "#fff", fontWeight: 700, fontFamily: FONT_UI, fontSize: 16 }}>
              C
            </Typography>
          </Box>
        </Box>

        <Stack spacing={0.5}>
          <Typography sx={{ fontFamily: FONT_UI, fontWeight: 600, fontSize: 16, color: LIGHT_TOKENS.ink }}>
            {message}
          </Typography>
          {subtext && (
            <Typography sx={{ fontFamily: FONT_UI, fontSize: 13, color: LIGHT_TOKENS.slate }}>
              {subtext}
            </Typography>
          )}
        </Stack>
      </Stack>
    </Box>
  );
}
