//===========================================================================================
// Include Only Once
//===========================================================================================
#pragma once
//===========================================================================================
// Libraries to Include
//===========================================================================================
#include "Vertex.h"
//===========================================================================================
// Settings Namespace Header
//===========================================================================================
namespace Settings {
    //=======================================================================================
    // Define Variables
    //=======================================================================================
    inline const float pi = 3.14159265358979323846f;
    inline const float DEG_TO_RAD = pi / 180.0f;
    inline const float FOV = 90.0f;
    inline const float rotationSpeed = 3;
    inline const Vertex startingPos = { 0.0f, -0.4f, -0.25f };
    inline const Vertex secondCubeOffset = { 0.5f, 0.5f, 0.5f };
    inline const Vertex cube2Scale = { 0.5f, 0.5f, 0.5f };
    inline const float gridGroundY = 0.0f;
    inline const unsigned int SCREEN_WIDTH = 600;
    inline const unsigned int SCREEN_HEIGHT = 500;
    inline float DepthBuffer[SCREEN_WIDTH * SCREEN_HEIGHT];
    inline const unsigned int RS_NUM_PIXELS = SCREEN_WIDTH * SCREEN_HEIGHT;
    inline const char* PROGRAM_TITLE = "CG Triangles Spicer, Alexander Sept, 2026";
    inline unsigned int BackBuffer[RS_NUM_PIXELS] = { 0 };
    // Convert Vertical FOV to radians and take half
    inline float aspectRatio = (float)SCREEN_HEIGHT / SCREEN_WIDTH;
    inline float halfFovRad = (FOV * 0.5f) * radConvert;
    // 2. YScale = cotangent( 1/2 Vertical FOV )
    inline float yScale = 1.0f / std::tan(halfFovRad);
    // 3. XScale = YScale * AspectRatio (or YScale / AspectRatio depending on width/height vs height/width) height / width
    inline float xScale = yScale * aspectRatio; // yScale * aspectRatio;
    inline float zNear = 0.1f;
    inline float zFar = 10.f;
    inline unsigned int StarsToMake = 3000;
    //=======================================================================================
};
//===========================================================================================
// End of Settings Namespace Header
//===========================================================================================