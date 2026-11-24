// Length of the e-mail verification code the backend sends (6 digits since the
// security update). Every OTP screen reads it from here.
export const OTP_LENGTH = 6;

export const emptyOtp = () => Array<string>(OTP_LENGTH).fill("");

// One box per digit; the grid shares the card's width, so six boxes fit a 360 px phone.
export const OTP_GRID_CLASS = "grid grid-cols-6 gap-2 sm:gap-3 w-full max-w-[22rem] mx-auto";

// px-0 and md:text-2xl override the base Input's padding and md:text-sm.
export const OTP_INPUT_CLASS =
  "w-full h-auto aspect-square px-0 text-center text-xl sm:text-2xl md:text-2xl font-bold rounded-xl border border-gray-300 shadow-sm bg-white focus-visible:ring-2 focus-visible:ring-[#DC3173]/70 focus-visible:border-[#DC3173] group-hover:border-[#DC3173]/50 transition-all duration-300";
