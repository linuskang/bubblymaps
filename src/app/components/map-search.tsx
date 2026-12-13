"use client";

import { useEffect, useState } from "react";
import ClearIcon from "@mui/icons-material/Clear";
import MenuIcon from "@mui/icons-material/Menu";
import SearchIcon from "@mui/icons-material/Search";
import WaterDropIcon from "@mui/icons-material/WaterDrop";
import {
  Box,
  Chip,
  CircularProgress,
  ClickAwayListener,
  Divider,
  IconButton,
  InputBase,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";

import { MapDrawer } from "@/app/components/map-drawer";
import { useTRPC } from "@/trpc/client";

export interface MapTarget {
  id: number;
  lng: number;
  lat: number;
  approved: boolean;
  nonce: number;
}

interface MapSearchProps {
  is3D?: boolean;
  onToggle3D?: (enabled: boolean) => void;
  showUnapproved?: boolean;
  onToggleShowUnapproved?: (enabled: boolean) => void;
  selectedId: number | null;
  draftQuery: string | null;
  onDraftQueryChange: (value: string | null) => void;
  onSelectBubbler?: (target: MapTarget) => void;
  onClearAll?: () => void;
}

export function MapSearch({
  is3D = true,
  onToggle3D,
  showUnapproved = false,
  onToggleShowUnapproved,
  selectedId,
  draftQuery,
  onDraftQueryChange,
  onSelectBubbler,
  onClearAll,
}: MapSearchProps) {
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const { data: selectedBubbler } = useQuery(
    trpc.bubbler.get.queryOptions(
      selectedId !== null ? { id: selectedId } : skipToken,
    ),
  );

  const inputValue = draftQuery ?? selectedBubbler?.name ?? "";

  useEffect(() => {
    const trimmed = (draftQuery ?? "").trim();
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 250);
    return () => clearTimeout(timer);
  }, [draftQuery]);

  const { data: results = [], isFetching: searching } = useQuery(
    trpc.bubbler.search.queryOptions(
      debouncedQuery.length >= 2
        ? { query: debouncedQuery, showUnapproved }
        : skipToken,
    ),
  );

  const selectResult = (bubbler: (typeof results)[number]) => {
    queryClient.setQueryData(
      trpc.bubbler.get.queryKey({ id: bubbler.id }),
      bubbler,
    );
    onDraftQueryChange(bubbler.name);
    setFocused(false);
    onSelectBubbler?.({
      id: bubbler.id,
      lng: bubbler.lng,
      lat: bubbler.lat,
      approved: bubbler.approved,
      nonce: Date.now(),
    });
  };

  const showDropdown =
    focused &&
    draftQuery !== null &&
    debouncedQuery.length >= 2 &&
    (results.length > 0 || !searching);
  const showClear = Boolean(inputValue) || selectedId !== null;

  return (
    <>
      <ClickAwayListener onClickAway={() => setFocused(false)}>
        <Paper
          elevation={4}
          sx={{
            position: "absolute",
            top: 16,
            left: 16,
            zIndex: 10,
            width: { xs: "calc(100% - 32px)", sm: 392 },
            borderRadius: "24px",
            overflow: "hidden",
            boxShadow:
              "0 2px 6px rgba(0, 0, 0, 0.3), 0 1px 2px rgba(0, 0, 0, 0.15)",
          }}
        >
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              if (results[0]) {
                selectResult(results[0]);
              }
            }}
            sx={{
              display: "flex",
              alignItems: "center",
              height: 48,
              px: 1,
            }}
          >
            <Tooltip title="Menu">
              <IconButton
                aria-label="Open menu"
                onClick={() => setDrawerOpen(true)}
                sx={{ p: 1 }}
              >
                <MenuIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            <InputBase
              value={inputValue}
              onFocus={() => setFocused(true)}
              onChange={(e) => onDraftQueryChange(e.target.value)}
              placeholder="Search for bubblers..."
              inputProps={{ "aria-label": "Search Bubbly Maps" }}
              sx={{ flex: 1, ml: 0.75, fontSize: "0.95rem" }}
            />

            {searching ? (
              <Box sx={{ display: "flex", alignItems: "center", p: 1 }}>
                <CircularProgress size={18} />
              </Box>
            ) : showClear ? (
              <Tooltip title={selectedId !== null ? "Close" : "Clear search"}>
                <IconButton
                  aria-label={selectedId !== null ? "Close" : "Clear search"}
                  onClick={() => {
                    onDraftQueryChange(null);
                    setDebouncedQuery("");
                    setFocused(false);
                    onClearAll?.();
                  }}
                  sx={{ p: 1, color: "text.secondary" }}
                >
                  <ClearIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : (
              <Tooltip title="Search">
                <IconButton
                  type="submit"
                  aria-label="Search"
                  sx={{ p: 1, color: "text.secondary" }}
                >
                  <SearchIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>

          {showDropdown && (
            <>
              <Divider />
              {results.length > 0 ? (
                <List dense disablePadding sx={{ py: 0.5 }}>
                  {results.map((bubbler) => (
                    <ListItemButton
                      key={bubbler.id}
                      onClick={() => selectResult(bubbler)}
                      sx={{ px: 2, py: 1 }}
                    >
                      <ListItemIcon sx={{ minWidth: 36 }}>
                        <WaterDropIcon
                          fontSize="small"
                          color={bubbler.approved ? "primary" : "warning"}
                        />
                      </ListItemIcon>
                      <ListItemText
                        primary={
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ alignItems: "center" }}
                          >
                            <Typography variant="body2" noWrap>
                              {bubbler.name}
                            </Typography>
                            {!bubbler.approved && (
                              <Chip
                                label="Unapproved"
                                size="small"
                                color="warning"
                                variant="outlined"
                                sx={{ height: 18, fontSize: "0.68rem" }}
                              />
                            )}
                          </Stack>
                        }
                        secondary={
                          bubbler.region ??
                          `${bubbler.lat.toFixed(4)}, ${bubbler.lng.toFixed(4)}`
                        }
                        slotProps={{
                          primary: { component: "div" },
                          secondary: {
                            variant: "caption",
                            noWrap: true,
                          },
                        }}
                      />
                    </ListItemButton>
                  ))}
                </List>
              ) : (
                <Box sx={{ px: 2.5, py: 1.5 }}>
                  <Typography variant="body2" color="text.secondary">
                    No bubblers found
                  </Typography>
                </Box>
              )}
            </>
          )}
        </Paper>
      </ClickAwayListener>

      <MapDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        is3D={is3D}
        onToggle3D={onToggle3D}
        showUnapproved={showUnapproved}
        onToggleShowUnapproved={onToggleShowUnapproved}
      />
    </>
  );
}
