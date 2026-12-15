#!/bin/sh
# render the review set: name, query, size
R=${1:-r1}
LIST='[["?hud=0&view=entre","'$R'-entrance-evening",800,1000],["?hud=0&view=bar","'$R'-bar-evening",800,1000],["?hud=0&view=soffor","'$R'-sofas-evening",800,1000],["?hud=0&view=fonster&preset=dag","'$R'-window-day",800,1000],["?hud=0&view=entre","'$R'-entrance-evening-wide",1000,700],["?hud=0&view=bar","'$R'-bar-evening-wide",1000,700],["?hud=0&view=soffor","'$R'-sofas-evening-wide",1000,700],["?hud=0&view=fonster&preset=dag","'$R'-window-day-wide",1000,700],["?hud=0&view=entre&preset=dag","'$R'-entrance-day-wide",1000,700]]'
LIST="$LIST" node shot.mjs 2>&1 | grep -v "GPU stall"
