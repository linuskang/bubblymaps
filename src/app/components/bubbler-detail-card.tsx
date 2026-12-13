"use client";

import { useRef, useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DirectionsIcon from "@mui/icons-material/Directions";
import EditIcon from "@mui/icons-material/Edit";
import FlagIcon from "@mui/icons-material/Flag";
import HandymanIcon from "@mui/icons-material/Handyman";
import ImageNotSupportedIcon from "@mui/icons-material/ImageNotSupported";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import PersonIcon from "@mui/icons-material/Person";
import PlaceIcon from "@mui/icons-material/Place";
import ScheduleIcon from "@mui/icons-material/Schedule";
import ShareIcon from "@mui/icons-material/Share";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Paper,
  Skeleton,
  Stack,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";

interface BubblerDetail {
  id: number;
  name: string;
  lat: number;
  lng: number;
  addedBy: string;
  image: string | null;
  region: string | null;
  description: string | null;
  maintainer: string | null;
  amenities: readonly string[];
  approved: boolean;
  updatedAt: string | Date;
}

interface BubblerDetailCardProps {
  bubbler: BubblerDetail | null | undefined;
  isLoading: boolean;
  onClose?: () => void;
}

const PEEK_RATIO = 0.36;
const EXPANDED_RATIO = 0.88;
const DISMISS_RATIO = 0.18;

function formatAmenity(value: string) {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatDate(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function ActionButton({
  label,
  ariaLabel,
  icon,
  primary = false,
  href,
  onClick,
}: {
  label: string;
  ariaLabel?: string;
  icon: React.ReactNode;
  primary?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const buttonSx = primary
    ? {
        bgcolor: "primary.main",
        color: "primary.contrastText",
        width: 40,
        height: 40,
        "&:hover": { bgcolor: "primary.dark" },
      }
    : {
        border: 1,
        borderColor: "divider",
        color: "primary.main",
        width: 40,
        height: 40,
      };

  return (
    <Stack spacing={0.75} sx={{ alignItems: "center" }}>
      {href ? (
        <IconButton
          component="a"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={ariaLabel ?? label}
          sx={buttonSx}
        >
          {icon}
        </IconButton>
      ) : (
        <IconButton
          onClick={onClick}
          aria-label={ariaLabel ?? label}
          sx={buttonSx}
        >
          {icon}
        </IconButton>
      )}
      <Typography variant="caption" color="primary" sx={{ fontWeight: 500 }}>
        {label}
      </Typography>
    </Stack>
  );
}

export function BubblerDetailCard({
  bubbler,
  isLoading,
  onClose,
}: BubblerDetailCardProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  // Mobile bottom sheet drag state (height as fraction of viewport)
  const [sheetRatio, setSheetRatio] = useState(PEEK_RATIO);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef(0);
  const dragStartRatioRef = useRef(PEEK_RATIO);
  const movedRef = useRef(false);

  const coordsText = bubbler
    ? `${bubbler.lat.toFixed(5)}, ${bubbler.lng.toFixed(5)}`
    : "";

  const directionsUrl = bubbler
    ? `https://www.google.com/maps/dir/?api=1&destination=${bubbler.lat},${bubbler.lng}`
    : "#";

  const handleCopyCoords = async () => {
    if (!coordsText) return;
    await navigator.clipboard.writeText(coordsText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    if (!bubbler) return;
    const shareUrl = `${window.location.origin}/?bubblerId=${bubbler.id}#16/${bubbler.lat.toFixed(5)}/${bubbler.lng.toFixed(5)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: bubbler.name,
          text: bubbler.description ?? `Water bubbler at ${coordsText}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall back to clipboard if user cancels or share fails
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    setShared(true);
    setTimeout(() => setShared(false), 1800);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMobile) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartYRef.current = e.clientY;
    dragStartRatioRef.current = sheetRatio;
    movedRef.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const deltaY = dragStartYRef.current - e.clientY;
    if (Math.abs(deltaY) > 6) {
      movedRef.current = true;
    }
    const vh = window.innerHeight || 1;
    const next = Math.min(
      0.94,
      Math.max(0.1, dragStartRatioRef.current + deltaY / vh),
    );
    setSheetRatio(next);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);

    if (!movedRef.current) {
      // Tap on handle toggles between peek and expanded
      setSheetRatio((prev) =>
        prev > (PEEK_RATIO + EXPANDED_RATIO) / 2 ? PEEK_RATIO : EXPANDED_RATIO,
      );
      return;
    }

    if (sheetRatio < DISMISS_RATIO) {
      onClose?.();
      return;
    }

    const midpoint = (PEEK_RATIO + EXPANDED_RATIO) / 2;
    setSheetRatio(sheetRatio >= midpoint ? EXPANDED_RATIO : PEEK_RATIO);
  };

  const updatedLabel = bubbler ? formatDate(bubbler.updatedAt) : null;

  const heroImage = (
    <Box
      sx={{
        position: "relative",
        width: "100%",
        height: isMobile ? 190 : 240,
        flexShrink: 0,
        bgcolor: "action.hover",
        overflow: "hidden",
        borderRadius: isMobile ? 2 : 0,
      }}
    >
      {isLoading ? (
        <Skeleton variant="rectangular" width="100%" height="100%" />
      ) : bubbler?.image ? (
        <Box
          component="img"
          src={bubbler.image}
          alt={bubbler.name}
          sx={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
          }}
        />
      ) : (
        <Stack
          spacing={1}
          sx={{
            width: "100%",
            height: "100%",
            pt: isMobile ? 0 : 6,
            alignItems: "center",
            justifyContent: "center",
            color: "text.secondary",
          }}
        >
          <ImageNotSupportedIcon sx={{ fontSize: 32, opacity: 0.6 }} />
          <Typography variant="body2" color="text.secondary">
            No image
          </Typography>
        </Stack>
      )}
    </Box>
  );

  return (
    <Paper
      elevation={6}
      square={!isMobile}
      sx={
        isMobile
          ? {
              position: "fixed",
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 11,
              height: `${Math.round(sheetRatio * 100)}dvh`,
              display: "flex",
              flexDirection: "column",
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              overflow: "hidden",
              boxShadow: "0 -4px 20px rgba(0, 0, 0, 0.35)",
              transition: isDragging ? "none" : "height 220ms ease",
              pb: "env(safe-area-inset-bottom)",
            }
          : {
              position: "absolute",
              top: 0,
              left: 0,
              bottom: 0,
              zIndex: 9,
              width: 424,
              display: "flex",
              flexDirection: "column",
              overflowY: "auto",
              borderRight: 1,
              borderColor: "divider",
              boxShadow: "2px 0 12px rgba(0, 0, 0, 0.28)",
            }
      }
    >
      {/* Mobile drag handle */}
      {isMobile && (
        <Box
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            py: 1.5,
            cursor: "grab",
            touchAction: "none",
            flexShrink: 0,
          }}
        >
          <Box
            sx={{
              width: 40,
              height: 4,
              borderRadius: 9999,
              bgcolor: "text.disabled",
            }}
          />
        </Box>
      )}

      {/* Desktop hero image at very top (search bar floats over it) */}
      {!isMobile && heroImage}

      {/* Scrollable body */}
      <Box
        sx={{
          flex: 1,
          overflowY: "auto",
          overscrollBehavior: "contain",
        }}
      >
        {/* Title & category */}
        <Box sx={{ px: 3, pt: isMobile ? 0.5 : 2.25, pb: 1.5 }}>
          {isLoading ? (
            <Stack spacing={1}>
              <Skeleton variant="text" width="75%" height={34} />
              <Skeleton variant="text" width="45%" height={20} />
            </Stack>
          ) : (
            <>
              <Typography
                variant="h5"
                sx={{ fontWeight: 500, lineHeight: 1.25 }}
              >
                {bubbler?.name ?? "Bubbler"}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.5 }}
              >
                Drinking fountain
              </Typography>
              {bubbler && !bubbler.approved && (
                <Alert severity="warning" sx={{ mt: 1.5, py: 0.25 }}>
                  This bubbler was added by the community and is pending
                  approval. The information shown may not be accurate.
                </Alert>
              )}
            </>
          )}
        </Box>

        <Divider />

        {/* Google Maps circular action buttons */}
        {!isLoading && bubbler && (
          <>
            <Stack
              direction="row"
              sx={{ justifyContent: "space-around", px: 2, py: 2 }}
            >
              <ActionButton
                label="Directions"
                href={directionsUrl}
                primary
                icon={<DirectionsIcon fontSize="small" />}
              />
              <ActionButton
                label={copied ? "Copied" : "Coords"}
                ariaLabel="Copy coordinates"
                onClick={handleCopyCoords}
                icon={
                  copied ? (
                    <CheckIcon fontSize="small" />
                  ) : (
                    <ContentCopyIcon fontSize="small" />
                  )
                }
              />
              <ActionButton
                label={shared ? "Copied" : "Share"}
                ariaLabel="Share"
                onClick={handleShare}
                icon={
                  shared ? (
                    <CheckIcon fontSize="small" />
                  ) : (
                    <ShareIcon fontSize="small" />
                  )
                }
              />
              <ActionButton
                label="Report"
                ariaLabel="Report an issue"
                icon={<FlagIcon fontSize="small" />}
              />
            </Stack>

            <Divider />
          </>
        )}

        {/* Mobile hero image sits below the action buttons like Google Maps */}
        {isMobile && <Box sx={{ px: 2.5, pt: 2 }}>{heroImage}</Box>}

        {/* Details Content */}
        {isLoading ? (
          <Stack spacing={2} sx={{ p: 3 }}>
            <Skeleton variant="text" width="80%" />
            <Skeleton variant="text" width="65%" />
            <Skeleton variant="text" width="90%" />
          </Stack>
        ) : (
          bubbler && (
            <Box>
              <List dense sx={{ py: 1 }}>
                {bubbler.region && (
                  <ListItem sx={{ px: 3, py: 1 }}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <PlaceIcon fontSize="small" color="primary" />
                    </ListItemIcon>
                    <ListItemText primary={bubbler.region} />
                  </ListItem>
                )}

                <ListItem sx={{ px: 3, py: 1 }}>
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    <MyLocationIcon fontSize="small" color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={coordsText}
                    slotProps={{
                      primary: {
                        sx: { fontFamily: "monospace", fontSize: "0.85rem" },
                      },
                    }}
                  />
                </ListItem>

                {bubbler.maintainer && (
                  <ListItem sx={{ px: 3, py: 1 }}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <HandymanIcon fontSize="small" color="primary" />
                    </ListItemIcon>
                    <ListItemText
                      primary={`Maintained by ${bubbler.maintainer}`}
                    />
                  </ListItem>
                )}

                {bubbler.addedBy && (
                  <ListItem sx={{ px: 3, py: 1 }}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <PersonIcon fontSize="small" color="primary" />
                    </ListItemIcon>
                    <ListItemText primary={`Added by ${bubbler.addedBy}`} />
                  </ListItem>
                )}

                {updatedLabel && (
                  <ListItem sx={{ px: 3, py: 1 }}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <ScheduleIcon fontSize="small" color="primary" />
                    </ListItemIcon>
                    <ListItemText primary={`Updated ${updatedLabel}`} />
                  </ListItem>
                )}
              </List>

              {bubbler.description && (
                <>
                  <Divider />
                  <Box sx={{ px: 3, py: 2 }}>
                    <Typography
                      variant="subtitle2"
                      sx={{ fontWeight: 600, mb: 0.75 }}
                    >
                      Description
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {bubbler.description}
                    </Typography>
                  </Box>
                </>
              )}

              {bubbler.amenities.length > 0 && (
                <>
                  <Divider />
                  <Box sx={{ px: 3, py: 2 }}>
                    <Typography
                      variant="subtitle2"
                      sx={{ fontWeight: 600, mb: 1 }}
                    >
                      Amenities
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      useFlexGap
                      sx={{ flexWrap: "wrap" }}
                    >
                      {bubbler.amenities.map((amenity) => (
                        <Chip
                          key={amenity}
                          label={formatAmenity(amenity)}
                          size="small"
                          variant="outlined"
                        />
                      ))}
                    </Stack>
                  </Box>
                </>
              )}

              <Divider />
              <Box sx={{ px: 3, py: 2 }}>
                <Button
                  fullWidth
                  variant="contained"
                  startIcon={<EditIcon fontSize="small" />}
                  sx={{
                    borderRadius: 9999,
                    textTransform: "none",
                    fontWeight: 600,
                  }}
                >
                  Suggest an edit
                </Button>
              </Box>
            </Box>
          )
        )}
      </Box>
    </Paper>
  );
}
