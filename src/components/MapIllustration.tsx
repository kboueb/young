import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { RoundSticker, ScoreSticker } from "./Sticker";
import { StickIn, type IconName } from "./ui";
import { colors } from "../theme";

// Les adresses posées sur la carte dessinée : position en pourcentage du cadre, pour suivre n'importe quelle taille.
const PINS: { icon: IconName; score: number; left: `${number}%`; top: `${number}%`; size: number; tilt: number }[] = [
  { icon: "rice", score: 9.5, left: "54%", top: "30%", size: 84, tilt: -6 },
  { icon: "glass-cocktail", score: 8, left: "27%", top: "47%", size: 64, tilt: 5 },
  { icon: "beach", score: 8.5, left: "70%", top: "62%", size: 68, tilt: -4 },
  { icon: "noodles", score: 7, left: "40%", top: "72%", size: 58, tilt: 6 },
  { icon: "hamburger", score: 4.5, left: "74%", top: "18%", size: 52, tilt: -3 },
];

/** Une carte dessinée aux teintes de l'app, avec des adresses notées : ce que l'on trouve une fois connecté. */
export default function MapIllustration() {
  return (
    <View style={styles.frame} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 800 900" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Rect width="800" height="900" fill="#E6EEE0" />
        {/* L'océan : une côte qui descend en presqu'île. */}
        <Path fill="#BDE0F3" d="M0 0H250C215 80 150 120 165 215C182 320 95 350 120 470C142 575 250 590 285 690C312 768 290 840 335 900H0Z" />
        <Path fill="#BDE0F3" d="M800 560C735 590 690 650 700 730C708 800 660 850 650 900H800Z" />
        {/* Parcs. */}
        <Path fill="#D5E6CB" d="M430 120c50-20 105 5 110 50s-40 78-92 72-70-100-18-122z" />
        <Path fill="#D5E6CB" d="M330 540c38-12 80 10 78 46s-44 52-80 40-34-74 2-86z" />
        {/* Grands axes, puis rues. */}
        <Path stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round" fill="none" d="M290 -10C330 150 420 260 470 400S560 700 520 910" />
        <Path stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round" fill="none" d="M180 300C330 330 520 300 810 350" />
        <Path stroke="#FFFFFF" strokeWidth="12" strokeLinecap="round" fill="none" d="M240 640C400 600 560 620 720 540" />
        <Path stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" fill="none" d="M330 80L640 40M380 210L700 170M590 30L640 330M700 170L740 350M250 420L470 400M300 500L500 470M500 470L760 440M610 350L650 560M560 620L600 880M400 610L430 880M330 760L590 740M700 730L560 760M230 190L360 170M150 480L300 500" />
      </Svg>

      {PINS.map((pin, i) => (
        <StickIn key={pin.icon} delay={120 + i * 110} style={[styles.pin, { left: pin.left, top: pin.top }]}>
          <View style={{ paddingRight: pin.size * 0.42, paddingBottom: pin.size * 0.26 }}>
            <RoundSticker icon={pin.icon} fill={colors.ink} ink={colors.white} size={pin.size} />
            <ScoreSticker score={pin.score} width={pin.size * 0.95} tilt={pin.tilt} style={styles.score} />
          </View>
        </StickIn>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, overflow: "hidden", backgroundColor: "#E6EEE0" },
  pin: { position: "absolute" },
  score: { position: "absolute", right: 0, bottom: 0 },
});
