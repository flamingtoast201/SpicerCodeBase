//===========================================================================================
// Libraries To Include
//===========================================================================================
#include "Helper.h"
//===========================================================================================
// Helper Class Implementation
//===========================================================================================
// Function, Random Between
//-------------------------------------------------------------------------------------------
// Returns an integer between [min, max] inclusive
int Helper::RandBetween(int min, int max) {
    return min + (rand() % (max - min + 1));
}
//===========================================================================================
// Function, Lerp Color
//-------------------------------------------------------------------------------------------
// Have to use static casts because otherwise you get warnings for possible loss of data. 
unsigned int Helper::LerpColor(unsigned int c0, unsigned int c1, float t) {
    // Unpack ARGB channels for Color 1 and explicitly cast to float
    float a0 = static_cast<float>((c0 >> 24) & 0xFF);
    float r0 = static_cast<float>((c0 >> 16) & 0xFF);
    float g0 = static_cast<float>((c0 >> 8) & 0xFF);
    float b0 = static_cast<float>(c0 & 0xFF);
    // Unpack ARGB channels for Color 2 and explicitly cast to float
    float a1 = static_cast<float>((c1 >> 24) & 0xFF);
    float r1 = static_cast<float>((c1 >> 16) & 0xFF);
    float g1 = static_cast<float>((c1 >> 8) & 0xFF);
    float b1 = static_cast<float>(c1 & 0xFF);
    // Lerp each channel individually by t
    unsigned int a = static_cast<unsigned int>(std::lerp(a0, a1, t) + 0.5f);
    unsigned int r = static_cast<unsigned int>(std::lerp(r0, r1, t) + 0.5f);
    unsigned int g = static_cast<unsigned int>(std::lerp(g0, g1, t) + 0.5f);
    unsigned int b = static_cast<unsigned int>(std::lerp(b0, b1, t) + 0.5f);
    // Repack into 0xAARRGGBB
    return (a << 24) | (r << 16) | (g << 8) | b;
}
//===========================================================================================
// End of Helper Class Implementation
//===========================================================================================