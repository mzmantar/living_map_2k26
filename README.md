--
## KARST-T is an autonomous tracked robotic system designed for underground and cave exploration in GPS-denied and communication-constrained environments.

  The project combines autonomous navigation, LiDAR and computer vision, distributed communication, and resilient mission management. Its Writer–Executor architecture allows a secondary robot to recover and continue an exploration mission if the primary robot fails or loses connectivity.

  The system uses a network of beacons to provide communication relays and persistent mission information, enabling robots to share maps, detected hazards, and mission states throughout the exploration area.

## KARST-T is designed to support autonomous exploration, environment mapping, obstacle detection, hazard identification, communication recovery, and mission continuity, with a Mission Control Station providing monitoring and optional operator intervention.

---
# Living Map

The `living_map` directory contains the main technical, architectural, simulation, software, and documentation resources developed for the **KARST-T autonomous underground exploration system**.

The folder is organized into several subdirectories, each corresponding to a specific part of the system.

---
# Directory Structure


living_map/
│
├── Technical_report/
│   ├── sequence_diag.png
│   ├── class_diagram.png
│   ├── article.pdf
│   ├── technical report krast-T.pdf
│   └── KARST-T tsyp 14 Failure Cases.pdf
│
├── Writer_Executor_robot/
│   ├── 2D Design KRAST-T.png
│   └── Writer_Executor.pdf
│
├── Beacon/
│   ├── Beacon.pdf
│   └── architecture of Beacon.png
│
├── Gateway/
│   ├── Gateway.pdf
│   └── architecture of gateway.png
│
├── simulation/
│   └── simulation ROBOT_MISSION/
│
├── dashboard/
│   └── mine-control-station/
│       ├── backend/
│       ├── database/
│       ├── frontend/
│       ├── docker-compose.yml
│       ├── README.md
│       └── back dashboard_simu.mov
│
└── compter_vision/
    └── architecture of computer vision/
