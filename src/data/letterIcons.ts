import {
  siMongodb,
  siIntel,
  siRust,
  siAndroid,
  siKubernetes,
  siAngular,
  siSqlite,
  siHtml5,
  siKotlin,
  siApple,
  siBlender,
  siIntellijidea,
  siReact,
  type SimpleIcon,
} from "simple-icons";
import aws from "../assets/icons/aws.svg";
import zebra from "../assets/icons/zebra.svg";

type LetterIcon = { name: string; path?: string; src?: string; color?: string; scale?: number };
function brand(icon: SimpleIcon, scale = 1, color = "#" + icon.hex): LetterIcon {
  return { name: icon.title, path: icon.path, color, scale };
}
const white = "#f2f2f2";
// Positions in “Mirza Akash Kabir”, ignoring spaces.
export const letterIcons: LetterIcon[] = [
  brand(siMongodb),
  brand(siIntel, 0.95),
  brand(siRust, 0.90, "#f06424"),
  { name: "Zebra", src: zebra },
  brand(siAndroid, 0.90),
  { name: "AWS", src: aws, scale: 0.90 },
  brand(siKubernetes, 0.82),
  brand(siAngular, 0.82),
  brand(siSqlite, 0.82),
  brand(siHtml5, 0.82),
  brand(siKotlin, 0.82),
  brand(siApple, 0.90, white),
  brand(siBlender, 0.90),
  brand(siIntellijidea, 0.82),
  brand(siReact, 0.95),
];


