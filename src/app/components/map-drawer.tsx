"use client";

import { useEffect, useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import DownloadIcon from "@mui/icons-material/Download";
import GroupIcon from "@mui/icons-material/Group";
import LightModeIcon from "@mui/icons-material/LightMode";
import SettingsBrightnessIcon from "@mui/icons-material/SettingsBrightness";
import ViewInArIcon from "@mui/icons-material/ViewInAr";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Skeleton,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useColorScheme } from "@mui/material/styles";
import { useQuery } from "@tanstack/react-query";

import { useTRPC } from "@/trpc/client";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface MapDrawerProps {
  open: boolean;
  onClose: () => void;
  is3D: boolean;
  onToggle3D?: (enabled: boolean) => void;
  showUnapproved: boolean;
  onToggleShowUnapproved?: (enabled: boolean) => void;
}

export function MapDrawer({
  open,
  onClose,
  is3D,
  onToggle3D,
  showUnapproved,
  onToggleShowUnapproved,
}: MapDrawerProps) {
  const { mode, setMode } = useColorScheme();
  const trpc = useTRPC();

  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);

  const { data: stats, isLoading: isLoadingStats } = useQuery(
    trpc.bubbler.stats.queryOptions(undefined, {
      enabled: open,
      staleTime: 60_000,
    }),
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    const isIosStandalone =
      "standalone" in navigator &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

    const updateStandalone = () => {
      setIsInstalled(mediaQuery.matches || isIosStandalone);
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setIsInstalled(true);
    };

    updateStandalone();
    mediaQuery.addEventListener("change", updateStandalone);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      mediaQuery.removeEventListener("change", updateStandalone);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === "accepted") {
        setInstallPrompt(null);
      }
      return;
    }
    setInstallHelpOpen(true);
  };

  const statItems = [
    { label: "Total bubblers", value: stats?.totalBubblers },
    { label: "Approved bubblers", value: stats?.approvedBubblers },
    { label: "Bubblers pending approval", value: stats?.unapprovedBubblers },
    { label: "Contributors", value: stats?.contributors },
  ];

  return (
    <>
      <Drawer
        anchor="left"
        open={open}
        onClose={onClose}
        slotProps={{
          paper: {
            sx: {
              bgcolor: "background.paper",
              borderRight: 1,
              borderColor: "divider",
            },
          },
        }}
      >
        <Box
          sx={{
            width: { xs: "100vw", sm: 424 },
            maxWidth: 424,
            height: "100%",
            display: "flex",
            flexDirection: "column",
          }}
          role="presentation"
        >
          <Stack
            direction="row"
            sx={{
              alignItems: "center",
              justifyContent: "space-between",
              px: 2.5,
              py: 1.75,
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Bubbly Maps
            </Typography>
            <IconButton size="small" aria-label="Close menu" onClick={onClose}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>

          <Divider />

          <List sx={{ flex: 1 }}>
            <ListItem
              sx={{ pr: 9 }}
              secondaryAction={
                <Switch
                  edge="end"
                  checked={is3D}
                  onChange={(e) => onToggle3D?.(e.target.checked)}
                  slotProps={{ input: { "aria-label": "3D view" } }}
                />
              }
            >
              <ListItemIcon sx={{ minWidth: 40 }}>
                <ViewInArIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary="3D view"
                secondary="Tilted buildings & perspective"
              />
            </ListItem>

            <ListItem
              sx={{ pr: 9 }}
              secondaryAction={
                <Switch
                  edge="end"
                  checked={showUnapproved}
                  onChange={(e) => onToggleShowUnapproved?.(e.target.checked)}
                  slotProps={{
                    input: { "aria-label": "Show community contributions" },
                  }}
                />
              }
            >
              <ListItemIcon sx={{ minWidth: 40 }}>
                <GroupIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText
                primary="Show community contributions"
                secondary="These fountains haven't been approved yet, are added by the community, and may not be accurate."
              />
            </ListItem>

            <Divider sx={{ my: 1 }} />

            <List dense disablePadding sx={{ pt: 1 }}>
              {statItems.map((item) => (
                <ListItem key={item.label} sx={{ px: 2, py: 0 }}>
                  <ListItemText
                    primary={item.label}
                    slotProps={{
                      primary: { variant: "body2", color: "text.secondary" },
                    }}
                  />
                  {isLoadingStats ? (
                    <Skeleton variant="text" width={40} />
                  ) : (
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {(item.value ?? 0).toLocaleString()}
                    </Typography>
                  )}
                </ListItem>
              ))}
            </List>
          </List>

          <Box sx={{ p: 2 }}>
            <ToggleButtonGroup
              fullWidth
              size="small"
              exclusive
              value={mode ?? "system"}
              onChange={(_, nextMode: "light" | "system" | "dark" | null) => {
                if (nextMode) setMode(nextMode);
              }}
              aria-label="Color theme"
            >
              <ToggleButton value="light" aria-label="Light mode">
                <LightModeIcon fontSize="small" />
              </ToggleButton>
              <ToggleButton value="system" aria-label="System mode">
                <SettingsBrightnessIcon fontSize="small" />
              </ToggleButton>
              <ToggleButton value="dark" aria-label="Dark mode">
                <DarkModeIcon fontSize="small" />
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>

          {!isInstalled && (
            <Box sx={{ px: 2, py: 1.5 }}>
              <Button
                fullWidth
                variant="contained"
                startIcon={<DownloadIcon fontSize="small" />}
                onClick={() => void handleInstallClick()}
                sx={{
                  textTransform: "none",
                  fontWeight: 600,
                }}
              >
                Install app
              </Button>
            </Box>
          )}
        </Box>
      </Drawer>

      <Dialog
        open={installHelpOpen}
        onClose={() => setInstallHelpOpen(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Install BubblyMaps</DialogTitle>
        <DialogContent>
          <DialogContentText>
            To install BubblyMaps on your device, open your browser menu and
            choose <strong>Add to Home Screen</strong> (on iOS Safari, tap the{" "}
            <strong>Share</strong> button first) or <strong>Install app</strong>{" "}
            from the address bar.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInstallHelpOpen(false)}>Got it</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
