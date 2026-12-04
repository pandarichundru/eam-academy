openbox >/tmp/window 2>&1 &
gsettings set org.gnome.desktop.interface toolkit-accessibility true
export ACCESSIBILITY_ENABLED=1 GTK_MODULES=gail:atk-bridge
orca --replace --debug-file=/tmp/orca.log >/tmp/reader 2>&1 &
sleep 5
python speech.py
tail -5 /tmp/reader
grep -i 'SPEECH OUTPUT' /tmp/orca.log | tail -16
