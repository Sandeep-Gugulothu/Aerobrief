cmake_minimum_required(VERSION 3.20)
project(aerobrief_engine VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(aerobrief_core
    src/context_engine.cpp
)

target_include_directories(aerobrief_core
    PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/include
)

add_executable(aerobrief_engine
    src/main.cpp
)
target_link_libraries(aerobrief_engine PRIVATE aerobrief_core)

enable_testing()
add_executable(aerobrief_tests
    tests/test_engine.cpp
)
target_link_libraries(aerobrief_tests PRIVATE aerobrief_core)
add_test(NAME AeroBriefEngineTests COMMAND aerobrief_tests)
