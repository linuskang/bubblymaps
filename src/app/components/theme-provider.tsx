"use client";

import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider, createTheme } from "@mui/material/styles";

const theme = createTheme({
  cssVariables: {
    colorSchemeSelector: "class",
  },
  colorSchemes: {
    light: {
      palette: {
        primary: {
          main: "#1a73e8",
        },
        background: {
          default: "#ffffff",
          paper: "#ffffff",
        },
        text: {
          primary: "#202124",
          secondary: "#5f6368",
        },
      },
    },
    dark: {
      palette: {
        primary: {
          main: "#8ab4f8",
        },
        background: {
          default: "#1f1f1f",
          paper: "#28292a",
        },
        text: {
          primary: "#e8eaed",
          secondary: "#9aa0a6",
        },
        divider: "rgba(255, 255, 255, 0.12)",
      },
    },
  },
  typography: {
    fontFamily: "Roboto, sans-serif",
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
  },
});

export function MuiThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
