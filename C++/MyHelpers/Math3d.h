//===========================================================================================
// Include Only Once
//===========================================================================================
#pragma once
//===========================================================================================
// Libraries to Include
//===========================================================================================
#include "Vertex.h"
#include <cstdlib>
#include <algorithm>
//===========================================================================================
// Math3d Namespace Header
//===========================================================================================
namespace Math3d {
    //=======================================================================================
    // Define Variables
    //=======================================================================================
    // Degrees to Radians constant
    const float pi = 3.14159265358979323846f;
    const float DEG_TO_RAD = pi / 180.0f;
    //=======================================================================================
    // Define Functions
    //=======================================================================================
    // Function, Make Identity Matrix
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 MakeIdentityMatrix() {
        Matrix4x4 m = {};
        m.xx = 1.0f;
        m.yy = 1.0f;
        m.zz = 1.0f;
        m.ww = 1.0f;
        return m;
    }
    //=======================================================================================
    // Function, Make Identity Matrix Overload Scale
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 MakeIdentityMatrix(const float& scaleX, const float& scaleY, const float& scaleZ) {
        Matrix4x4 m = {};
        m.xx = 1.0f * scaleX;
        m.yy = 1.0f * scaleY;
        m.zz = 1.0f * scaleZ;
        m.ww = 1.0f;
        return m;
    }
    //=======================================================================================
    // Function, Make Translation Matrix
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 MakeTranslation(float tx, float ty, float tz) {
        Matrix4x4 m = MakeIdentityMatrix();
        m.wx = tx;
        m.wy = ty;
        m.wz = tz;
        return m;
    }
    //=======================================================================================
    // Function, Make X Rotation Matrix
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 MakeRotationX(float degrees) {
        Matrix4x4 m = MakeIdentityMatrix();
        float radians = degrees * DEG_TO_RAD;
        float cosTheta = std::cos(radians);
        float sinTheta = std::sin(radians);
        // Set the rotation values for X-axis rotation
        m.yy = cosTheta;
        m.yz = -sinTheta;
        m.zy = sinTheta;
        m.zz = cosTheta;
        // Return the Result
        return m;
    }
    //=======================================================================================
    // Function, Make Y Rotation Matrix
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 MakeRotationY(float degrees) {
        Matrix4x4 m = MakeIdentityMatrix();
        float radians = degrees * DEG_TO_RAD;
        float cosTheta = std::cos(radians);
        float sinTheta = std::sin(radians);
        // Set the rotation values for Y-axis rotation
        m.xx = cosTheta;
        m.xz = sinTheta;
        m.zx = -sinTheta;
        m.zz = cosTheta;
        // Return the Result
        return m;
    }
    //=======================================================================================
    // Function, Make Z Rotation Matrix
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 MakeRotationZ(float degrees) {
        Matrix4x4 m = MakeIdentityMatrix();
        float radians = degrees * DEG_TO_RAD;
        float cosTheta = std::cos(radians);
        float sinTheta = std::sin(radians);
        // Set the rotation values for Z-axis rotation
        m.xx = cosTheta;
        m.xy = -sinTheta;
        m.yx = sinTheta;
        m.yy = cosTheta;
        // Return the Result
        return m;
    }
    //=======================================================================================
    // Function, Multiply Vertex by Matrix
    //---------------------------------------------------------------------------------------
    inline Vertex MultiplyVertexByMatrix(const Vertex& v, const Matrix4x4& m) {
        Vertex result = {};
        // Dot product with Column 0 -> x
        result.x = (v.x * m.xx) + (v.y * m.yx) + (v.z * m.zx) + (v.w * m.wx);
        // Dot product with Column 1 -> y
        result.y = (v.x * m.xy) + (v.y * m.yy) + (v.z * m.zy) + (v.w * m.wy);
        // Dot product with Column 2 -> z
        result.z = (v.x * m.xz) + (v.y * m.yz) + (v.z * m.zz) + (v.w * m.wz);
        // Dot product with Column 3 -> w
        result.w = (v.x * m.xw) + (v.y * m.yw) + (v.z * m.zw) + (v.w * m.ww);
        // Preserve vertex color
        result.color = v.color;
        result.u = v.u;
        result.v = v.v;
        return result;
    }
    //=======================================================================================
    // Function, Multiply Matrix by Matrix
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 MultiplyMatrixByMatrix(const Matrix4x4& m1, const Matrix4x4& m2) {
        Matrix4x4 mOut = {};
        // Row 0
        mOut.xx = (m1.xx * m2.xx) + (m1.xy * m2.yx) + (m1.xz * m2.zx) + (m1.xw * m2.wx);
        mOut.xy = (m1.xx * m2.xy) + (m1.xy * m2.yy) + (m1.xz * m2.zy) + (m1.xw * m2.wy);
        mOut.xz = (m1.xx * m2.xz) + (m1.xy * m2.yz) + (m1.xz * m2.zz) + (m1.xw * m2.wz);
        mOut.xw = (m1.xx * m2.xw) + (m1.xy * m2.yw) + (m1.xz * m2.zw) + (m1.xw * m2.ww);
        // Row 1
        mOut.yx = (m1.yx * m2.xx) + (m1.yy * m2.yx) + (m1.yz * m2.zx) + (m1.yw * m2.wx);
        mOut.yy = (m1.yx * m2.xy) + (m1.yy * m2.yy) + (m1.yz * m2.zy) + (m1.yw * m2.wy);
        mOut.yz = (m1.yx * m2.xz) + (m1.yy * m2.yz) + (m1.yz * m2.zz) + (m1.yw * m2.wz);
        mOut.yw = (m1.yx * m2.xw) + (m1.yy * m2.yw) + (m1.yz * m2.zw) + (m1.yw * m2.ww);
        // Row 2
        mOut.zx = (m1.zx * m2.xx) + (m1.zy * m2.yx) + (m1.zz * m2.zx) + (m1.zw * m2.wx);
        mOut.zy = (m1.zx * m2.xy) + (m1.zy * m2.yy) + (m1.zz * m2.zy) + (m1.zw * m2.wy);
        mOut.zz = (m1.zx * m2.xz) + (m1.zy * m2.yz) + (m1.zz * m2.zz) + (m1.zw * m2.wz);
        mOut.zw = (m1.zx * m2.xw) + (m1.zy * m2.yw) + (m1.zz * m2.zw) + (m1.zw * m2.ww);
        // Row 3
        mOut.wx = (m1.wx * m2.xx) + (m1.wy * m2.yx) + (m1.wz * m2.zx) + (m1.ww * m2.wx);
        mOut.wy = (m1.wx * m2.xy) + (m1.wy * m2.yy) + (m1.wz * m2.zy) + (m1.ww * m2.wy);
        mOut.wz = (m1.wx * m2.xz) + (m1.wy * m2.yz) + (m1.wz * m2.zz) + (m1.ww * m2.wz);
        mOut.ww = (m1.wx * m2.xw) + (m1.wy * m2.yw) + (m1.wz * m2.zw) + (m1.ww * m2.ww);
        // Preserve vertex color and UV coordinates through matrix transformations
        return mOut;
    }
    //=======================================================================================
    // Function, Inverse Matrix
    //---------------------------------------------------------------------------------------
    inline Matrix4x4 InverseMatrix(const Matrix4x4& m1) {
        Matrix4x4 mOut = {};
        // Step 1.) Take the 3x3 portion of the matrix and Transpose it (swap rows and columns)
        const Matrix4x4 copy = m1;
        // Row 0
        mOut.xx = copy.xx;
        mOut.xy = copy.yx;
        mOut.xz = copy.zx;
        mOut.xw = 0.0f;
        // Row 1
        mOut.yx = copy.xy;
        mOut.yy = copy.yy;
        mOut.yz = copy.zy;
        mOut.yw = 0.0f;
        // Row 2
        mOut.zx = copy.xz;
        mOut.zy = copy.yz;
        mOut.zz = copy.zz;
        mOut.zw = 0.0f;
        // Step 2.) Take your position vector and multiply it by the above 3x3 matrix.
        // Original translation vector from m1 (Row 3: wx, wy, wz)
        float posX = copy.wx;
        float posY = copy.wy;
        float posZ = copy.wz;
        // Multiply vector by the transposed 3x3 (mOut)
        float newX = (posX * mOut.xx) + (posY * mOut.yx) + (posZ * mOut.zx);
        float newY = (posX * mOut.xy) + (posY * mOut.yy) + (posZ * mOut.zy);
        float newZ = (posX * mOut.xz) + (posY * mOut.yz) + (posZ * mOut.zz);
        // Step 3.) Take the resulting vector, negate it and overwrite the old position.
        mOut.wx = -newX;
        mOut.wy = -newY;
        mOut.wz = -newZ;
        mOut.ww = 1.0f;
		// Return the Inverse Matrix
        return mOut;
    }
    //=======================================================================================
    // Function, Perspective Divide (XYZ / W)
    //---------------------------------------------------------------------------------------
    inline Vertex PerspectiveDivide(const Vertex& v) {
        Vertex out = v;
        if (out.w != 0.0f) {
            out.x /= out.w;
            out.y /= out.w;
            out.z /= out.w;
        }
        return out;
    }
    //=======================================================================================
    // Function, Dot Product
    //---------------------------------------------------------------------------------------
    inline float DotProduct(Vertex v1, Vertex v2) {
        return (v1.x * v2.x) + (v1.y * v2.y) + (v1.z * v2.z) + (v1.w * v2.w);
    }
    //=======================================================================================
    // Function, Implicit Line Equation
    //---------------------------------------------------------------------------------------
    inline float ImplicitLineEquation(float ax, float ay, float bx, float by, float px, float py) {
        return (by - ay) * (px - ax) - (bx - ax) * (py - ay);
    }
    //=======================================================================================
    // Function, Implicit Line Equation Overload for Screenspace
    //---------------------------------------------------------------------------------------
    // Overload for ScreenPoint or integer coordinates if needed
    inline float ImplicitLineEquation(int x0, int y0, int x1, int y1, int px, int py) {
        return static_cast<float>((y1 - y0) * (px - x0) - (x1 - x0) * (py - y0));
    }
    //=======================================================================================
    // Function, Saturate (Clamps value between 0.0 and 1.0)
    //---------------------------------------------------------------------------------------
    inline float saturate(float val) {
        return std::clamp(val, 0.0f, 1.0f);
    }
    //=======================================================================================
    // Function, Vector 3D Length
    //---------------------------------------------------------------------------------------
    inline float vec3_length(float x, float y, float z) {
        return std::sqrt((x * x) + (y * y) + (z * z));
    }
    //=======================================================================================
    // Function, Vector 3D Normalize
    //---------------------------------------------------------------------------------------
    inline void vec3_Normalize(float& x, float& y, float& z) {
        float len = vec3_length(x, y, z);
        if (len > 0.00001f) {
            float invLen = 1.0f / len;
            x *= invLen;
            y *= invLen;
            z *= invLen;
        }
    }
    //=======================================================================================
    // Function, Cross Product (Between two 3D vectors)
    //---------------------------------------------------------------------------------------
    inline void CrossProduct(float x1, float y1, float z1, float x2, float y2, float z2, float& outX, float& outY, float& outZ) {
        outX = (y1 * z2) - (z1 * y2);
        outY = (z1 * x2) - (x1 * z2);
        outZ = (x1 * y2) - (y1 * x2);
    }
    //=======================================================================================
        // Function, Combine Colors (Additive blending with 255 channel caps)
        //---------------------------------------------------------------------------------------
    inline unsigned int CombineColors(unsigned int c0, unsigned int c1) {
        unsigned int a0 = (c0 >> 24) & 0xFF;
        unsigned int r0 = (c0 >> 16) & 0xFF;
        unsigned int g0 = (c0 >> 8) & 0xFF;
        unsigned int b0 = c0 & 0xFF;
        unsigned int a1 = (c1 >> 24) & 0xFF;
        unsigned int r1 = (c1 >> 16) & 0xFF;
        unsigned int g1 = (c1 >> 8) & 0xFF;
        unsigned int b1 = c1 & 0xFF;
        unsigned int a = (a0 + a1 > 255u) ? 255u : (a0 + a1);
        unsigned int r = (r0 + r1 > 255u) ? 255u : (r0 + r1);
        unsigned int g = (g0 + g1 > 255u) ? 255u : (g0 + g1);
        unsigned int b = (b0 + b1 > 255u) ? 255u : (b0 + b1);
        return (a << 24) | (r << 16) | (g << 8) | b;
    }
    //=======================================================================================
        // Function, Lerp Color (Linear interpolation between two ARGB colors)
        //---------------------------------------------------------------------------------------
    inline unsigned int LerpColor(unsigned int colorA, unsigned int colorB, float t) {
        // Colors Point A
        float a0 = static_cast<float>((colorA >> 24) & 0xFF);
        float r0 = static_cast<float>((colorA >> 16) & 0xFF);
        float g0 = static_cast<float>((colorA >> 8) & 0xFF);
        float b0 = static_cast<float>(colorA & 0xFF);
        // Colors Point A1
        float a1 = static_cast<float>((colorB >> 24) & 0xFF);
        float r1 = static_cast<float>((colorB >> 16) & 0xFF);
        float g1 = static_cast<float>((colorB >> 8) & 0xFF);
        float b1 = static_cast<float>(colorB & 0xFF);
        // Out colors
        unsigned int outA = static_cast<unsigned int>(std::lerp(a0, a1, t) + 0.5f);
        unsigned int outR = static_cast<unsigned int>(std::lerp(r0, r1, t) + 0.5f);
        unsigned int outG = static_cast<unsigned int>(std::lerp(g0, g1, t) + 0.5f);
        unsigned int outB = static_cast<unsigned int>(std::lerp(b0, b1, t) + 0.5f);
        // Return statement
        return (outA << 24) | (outR << 16) | (outG << 8) | outB;
    }
    //=======================================================================================
    // Function, Modulate Colors (Multiplicative blending normalized to 0.0 - 1.0)
    //---------------------------------------------------------------------------------------
    inline unsigned int ModulateColors(unsigned int c0, unsigned int c1) {
        // Colors Point A
        float a0 = static_cast<float>((c0 >> 24) & 0xFF) / 255.0f;
        float r0 = static_cast<float>((c0 >> 16) & 0xFF) / 255.0f;
        float g0 = static_cast<float>((c0 >> 8) & 0xFF) / 255.0f;
        float b0 = static_cast<float>(c0 & 0xFF) / 255.0f;
        // Colors Point A1
        float a1 = static_cast<float>((c1 >> 24) & 0xFF) / 255.0f;
        float r1 = static_cast<float>((c1 >> 16) & 0xFF) / 255.0f;
        float g1 = static_cast<float>((c1 >> 8) & 0xFF) / 255.0f;
        float b1 = static_cast<float>(c1 & 0xFF) / 255.0f;
        // ARGB Value
        unsigned int a = static_cast<unsigned int>((a0 * a1) * 255.0f + 0.5f);
        unsigned int r = static_cast<unsigned int>((r0 * r1) * 255.0f + 0.5f);
        unsigned int g = static_cast<unsigned int>((g0 * g1) * 255.0f + 0.5f);
        unsigned int b = static_cast<unsigned int>((b0 * b1) * 255.0f + 0.5f);
        // Return Statement
        return (a << 24) | (r << 16) | (g << 8) | b;
    }
    //=======================================================================================
    // Function, Backface Culling Check (Screen Space 2D Cross Product)
    //---------------------------------------------------------------------------------------
    inline bool IsBackFace(int x0, int y0, int x1, int y1, int x2, int y2) {
        // Calculate the Z component of the 2D cross product (signed area of the screen triangle)
        float crossZ = static_cast<float>((x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0));
        // If crossZ <= 0.0f, the triangle is facing away from the camera (adjust operator if winding is reversed)
        return crossZ <= 0.0f;
    }
    //===========================================================================================
    // Function, Dispaly Line
    //-------------------------------------------------------------------------------------------
    inline void DisplayLine(const bool& thick = true) {
        if (thick) {
            std::cout << "//===========================================================================================" << std::endl;
        }
        else {
            std::cout << "//-------------------------------------------------------------------------------------------" << std::endl;
        }
    }
    //===========================================================================================
    // Function, Display Information Regarding Program
    //-------------------------------------------------------------------------------------------
    inline void DisplayInformation() {
        DisplayLine(true);
        std::cout << "COMPUTER GRAPHICS - ONLINE" << std::endl;
        DisplayLine(true);
        std::cout << "Full Sail University Online Course\n";
        std::cout << "Student: Spicer, Alexander C\n";
        std::cout << "21 October 2026\n";
        DisplayLine(true);
        std::cout << "Instructor - Travis Setz" << std::endl;
        DisplayLine(true);
        std::cout << "Today's lab will work on the assumption you have completed Assignment 3 and will continue \nworking from that point. We will introduce lighting concepts and model loading. The types of \nlights you will implement are directional, ambient, and point light with attenuation. Model \nloading will be given to you through a header file, you need to turn the data given to you \nfrom the header file into your own working structures. Camera movement will also need to be \nadjusted to fit more to what the demo is expecting of you. The camera needs to always focus \non the center of the model and orbit around that focal point.\n";
        DisplayLine(true);
        std::cout << "Program Information" << std::endl;
        DisplayLine(false);
        std::cout << "1.) Press [A] Key to Rotate Camera Left" << std::endl;
        std::cout << "2.) Press [D] Key to Rotate Camera Right" << std::endl;
        DisplayLine(true);
        std::cout << "Thank you for this assignment!" << std::endl;
        DisplayLine(true);
        std::cout << "End of Program Information" << std::endl;
        DisplayLine(true);
    }
    //=======================================================================================
};
//===========================================================================================
// End of Math3d Namespace Header
//===========================================================================================