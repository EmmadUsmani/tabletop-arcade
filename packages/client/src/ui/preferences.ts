import {
  nicknameSchema,
  type Passenger,
  passengerSchema,
} from "@tabletop-arcade/shared";

const nicknameKey = "tabletop-arcade:solo-nickname";
const lookKey = "tabletop-arcade:passenger";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice still holds for this visit.
  }
};

export const readNickname = () =>
  nicknameSchema.safeParse(read(nicknameKey)).data ?? "";
export const saveNickname = (nickname: string) => write(nicknameKey, nickname);
export const readLook = (): Passenger =>
  passengerSchema.safeParse(read(lookKey)).data ?? "fox";
export const saveLook = (look: Passenger) => write(lookKey, look);
