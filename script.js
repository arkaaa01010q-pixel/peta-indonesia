const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const mapStage = document.getElementById("mapStage");

const STROGE_KEY = "indonesia-map-planner-v1";
const labelLayar = document.getElementById("labelLayer");

const TRANSPORT = {
    Train : {color :"#33E339" ,speed : 120 ,costPerKm : 500},
    Bus: { color: "#A83BE8", speed: 80, costPerKm: 100 }, 
    Airplane: { color: "#000000", speed: 800, costPerKm: 1000 }
}

const connectModal = document.getElementById("connectModal");
const connectForm = document.getElementById("connectForm");
const connectInfo = document.getElementById("connectInfo");
const distanceInput = document.getElementById("distanceInput");
const modelcoInput = document.getElementById("modeInput");
const closeConnectBtn = document.getElementById("closeConnectBtn");
const cancelConnectBtn = document.getElementById("cancelConnectBtn");

const pinModal = document.getElementById("pinModal");
const pinFrom = document.getElementById("pinForm");
const pinNameInput = document.getElementById("pinNameInput");
const cancelPinBtn = document.getElementById("cancelPinBtn");
const closePinBtn = document.getElementById("closePinBtn");

const routeFromInput = document.getElementById("fromInput");
const routeToInput = document.getElementById("toInput");
const routeSortSelect = document.getElementById("sortBy");
const routeSearcBtn = document.getElementById("searchBtn");
const routeResults = document.getElementById("routeResults");

const mapImage = new Image();
mapImage.src = "indonesia.svg";
const pinImage = new Image();
pinImage.src = "map-pin.svg"

const stage = {
    view :{
        scale : 1,
        minScale : 1,
        maxScale : 6,
        offsetX : 0,
        offsetY : 0,
    },
    pointer :{
        panning : false ,   //status pointer
        lastX : 0,  
        lastY : 0,
        canvasX : 0,
        canvasY : 0,
    },
    pins : [],
    connection : [],
    peddingPinMapPos : null,
    connectFromPinId : null,
    peddingConnectTargetId : null,
    selectedConnectionId : null,
    activeRouteConnectionIds : [],
}


function resizeCanavs(){
    const rect = mapStage.getBoundingClientRect();
    canvas.width = Math.max(1,Math.round(rect.width));
    canvas.height = Math.max(1,Math.round(rect.height));
    fitMap();
    render();
}
function fitMap(){
    if(!mapImage.width || !mapImage.height || !canvas.width || !canvas.height) return;

    const cover = Math.max(
        canvas.width / mapImage.width,
        canvas.height / mapImage.height
    );

    stage.view.minScale = cover;
    if(stage.view.scale < cover){
        stage.view.scale = cover
    };

    //membuat skala peta
    const drawW = mapImage.width * stage.view.scale;
    const drawH = mapImage.height * stage.view.scale;

    //menepatkan peta ditenngah
    stage.view.offsetX = (canvas.width - drawW) /2;
    stage.view.offsetY = (canvas.height - drawH) /2;
}

function render(){  //menggambar ulang peta
    ctx.clearRect(0,0,canvas.width,canvas.height);

    const drawW = mapImage.width * stage.view.scale
    const drawH = mapImage.height * stage.view.scale;

    clamViewOffice()
    ctx.drawImage(mapImage,stage.view.offsetX , stage.view.offsetY , drawW ,drawH);
    drawConnection();
    darwPin();
    rendersLabel();
}

function clamViewOffice(){
    const drawW = mapImage.width * stage.view.scale;
    const drawH = mapImage.height * stage.view.scale;

    const minX = Math.min(0,canvas.width - drawW);
    const maxX = Math.max(0,canvas.width - drawW);
    const minY = Math.min(0,canvas.height - drawH);
    const maxY = Math.max(0,canvas.height - drawH);

    stage.view.offsetX = Math.min(maxX , Math.max(minX , stage.view.offsetX));
    stage.view.offsetY = Math.min(maxY , Math.max(minY , stage.view.offsetY));
};

function zoom(nextSlace , cursorX , cursorY){
    const stageOld = stage.view.scale;
    const clamped = Math.max(stage.view.minScale , Math.min(stage.view.maxScale,nextSlace));        //membatasi ukuran skala

    if(Math.abs(clamped - stageOld) < 0.00001) return;

    //mencari koordinat kursor
    const mapX = (cursorX - stage.view.offsetX) / stageOld;
    const mapY = (cursorY - stage.view.offsetY) / stageOld;

    stage.view.scale = clamped;
    stage.view.offsetX = cursorX - mapX * clamped;
    stage.view.offsetY = cursorY - mapY * clamped;
    clamViewOffice();
    render();
}



///////////////////////////////////////////////////////////////////////////////


//2

//fungsi save dan id unik
function uid(previx){
    return `${previx}-${Date.now()}-${Math.random().toString(30).slice(2,8)}`;
};
function saveState(){
    localStorage.setItem(STROGE_KEY,JSON.stringify({
        pins : stage.pins,
        connection : stage.connection
    }))
};
function loadState(){
    try{
        const raw = localStorage.getItem(STROGE_KEY);
        if(!raw)return;
        const parsed = JSON.parse(raw);
        if(Array.isArray(parsed.pins)) stage.pins = parsed.pins;
        if(Array.isArray(parsed.connection)) stage.connection = parsed.connection
    }catch(error){
        console.warn("failed to error",error);
    }
}

//fungsi koordinat
function mapToScreen(mapx,mapy){        //mengubah posisi saaat zoom
    return{
        x : mapx * stage.view.scale + stage.view.offsetX,
        y : mapy * stage.view.scale + stage.view.offsetY
    }
}
function screenToMap(screenX,screenY){
    return{
        x : (screenX -stage.view.offsetX) /stage.view.scale,
        y : (screenY - stage.view.offsetY)/ stage.view.scale,
    }
}

//membaut gambar
function darwPin(){
    if(!pinImage.complete)return;
    const pinW = 32;
    const pinH = 32;
    stage.pins.forEach((pin)=>{
        const point = mapToScreen(pin.x ,pin.y);
        const drawX = point.x  -pinW/2;
        const drawY = point.y - pinH/2;
        ctx.drawImage(pinImage,drawX,drawY,pinW,pinH)
    })
}
function openPinModel(mapPossition){
    stage.peddingPinMapPos = mapPossition;
    if(pinNameInput) pinNameInput.value = "";
    if(pinModal) pinModal.classList.remove("hidden");
    if(pinNameInput) pinNameInput.focus();
}
function addPin(name,position){
    const norma = name.trim();
    if(!norma) return;
    if(stage.pins.some((pin)=>pin.name === norma)){
        alert("nama sudah digunakan");
        return;
    }
    stage.pins.push({
        id : uid("pin"),
        name : norma,
        x : position.x,
        y : position.y
    });
    saveState();
    render();
}

function rendersLabel(e){
    if(!labelLayar)return;
    labelLayar.innerHTML = "";

    stage.pins.forEach((pin)=>{
        const point = mapToScreen(pin.x , pin.y);

        const label = document.createElement("div");
        label.className = "pin-label";

        if(stage.connectFromPinId === pin.id){
            label.classList.add("connecting")
        };

        label.addEventListener("click",(e)=>{
            e.stopPropagation();
            if(stage.connectFromPinId && stage.connectFromPinId !== pin.id){
                openConnectModel(stage.connectFromPinId, pin.id)
            }
        });

        label.style.left = `${point.x + 12}px`;
        label.style.top = `${point.y - 40}px`;

        const name = document.createElement("span");
        name.className  = 'pin-name';
        name.textContent = pin.name;

        const connectButton = document.createElement("button");
        connectButton.type = "button";
        connectButton.className = "label-btn";
        connectButton.title = "Connect";
        connectButton.textContent = "<>";
        connectButton.addEventListener("click",(e)=>{
            e.stopPropagation();
            stratConmection(pin.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "label-btn delete";
        deleteButton.title = "Delete-point";
        deleteButton.textContent = "Del";
        deleteButton.addEventListener("click",(e)=>{
            e.stopPropagation();
            deletePin(pin.id)
        });

        label.appendChild(name);
        label.appendChild(connectButton);
        label.appendChild(deleteButton);
        labelLayar.appendChild(label);
    })

}

//mengenai canvas dobelClik
function handleDoubleClik(e){
    if(!mapImage.complete || !pinImage.complete)return;
    const rect = canvas.getBoundingClientRect();
    const drawX = e.clientX - rect.left;
    const drawY = e.clientY - rect.top;
    const mapPossition = screenToMap(drawX,drawY);
    openPinModel(mapPossition);
}

//fungsi cancel
function closeBtn(){
    if(pinModal) pinModal.classList.add("hidden");
    stage.peddingPinMapPos = null;
}

//fungsi delete
function deletePin(pinId){
    stage.pins = stage.pins.filter((pin)=>pin.id !== pinId);
    stage.connection = stage.connection.filter((con)=>{
        return con.fromPinId !== pinId && con.toPinId !== pinId
    });
    if(stage.connectFromPinId === pinId){
        stage.connectFromPinId = null
    }
    saveState();
    render();
}


///////////////////////////////////////////////////////////////////////////////////

//3

function pairKey(a,b){
    return [a,b].sort().join("::");
}

function buildingConnetionGroup(){
    const ground = new Map();

    stage.connection.forEach((con)=>{
        const key = pairKey(con.fromPinId , con.toPinId);
        if(!ground.has(key)) ground.set(key, []);
        ground.get(key).push(con)
    });

    ground.forEach((list)=>{
        list.sort((a,b)=>a.mode.localeCompare(b.mode));
    });

    return ground;
}

function getOffsetInfo(groupSize , index ,gapPx =10){
    const center = (groupSize -1) /2;
    const offsetPx = (index - center) * gapPx;
    return {offsetPx};
}

//membuat gambar connect
function drawConnection(){
    const ground = buildingConnetionGroup();

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "12px Segoe UI";

    stage.connection.forEach((con)=>{
        const score = stage.pins.find((p)=>p.id === con.fromPinId);
        const target = stage.pins.find((p)=>p.id === con.toPinId);
        if(!score || !target)return;

        const transport = TRANSPORT[con.mode] || TRANSPORT.Train;
        const start = mapToScreen(score.x ,score.y);
        const end = mapToScreen(target.x ,target.y);

        const key = pairKey(con.fromPinId,con.toPinId);
        const group = ground.get(key) || [con];
        const index = group.findIndex((item)=>item.id === con.id);
        const {offsetPx} = getOffsetInfo(group.length ,index);

        const dx = end.x - start.x;
        const dy = (end.y - 16) - (start.y -16);
        const lenght = Math.hypot(dx,dy) || 1;
        const nx = -dy / lenght;
        const ny = dx / lenght;

        const sx = start.x + nx * offsetPx;
        const sy = start.y -16 + ny * offsetPx;
        const ex = end.x + nx * offsetPx;
        const ey = end.y - 16 + ny * offsetPx;

        ctx.lineWidth = con.id === stage.selectedConnectionId ? 4 : 2.5;
        ctx.strokeStyle = transport.color;
        ctx.beginPath();
        ctx.moveTo(sx,sy);
        ctx.lineTo(ex,ey);
        ctx.stroke();

        const midX = (sx + ex) /2;
        const midY = (sy + ey) /2;
        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.fillRect(midX - 26,midY -9,52,18);
        ctx.strokeStyle = transport.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(midX - 26,midY -9,52,18);
        ctx.fillStyle = transport.color;
        ctx.fillText(`${con.distanceKm}`, midX, midY);
    });
    ctx.restore();
}


//
function stratConmection(pinId){
    stage.connectFromPinId = pinId;
    stage.selectedConnectionId = null;
    rendersLabel();
}
function addConection(fromPinId,toPinId,mode,distanceKm){
    const key = pairKey(fromPinId,toPinId);
    const exiting = stage.connection.find((con)=>{
        return pairKey(con.fromPinId ,con.toPinId) === key && con.mode === mode;
    });
    if(exiting){
        exiting.distanceKm = distanceKm;
    }else{
        stage.connection.push({
            id : uid("link"),
            fromPinId,
            toPinId,
            mode,
            distanceKm
        });
    }
    saveState();
    render();
}
function openConnectModel(fromPinId,toPinId){
    const fromPin = stage.pins.find((pin)=>pin.id === fromPinId);
    const toPin = stage.pins.find((pin)=>pin.id === toPinId);

    stage.peddingConnectTargetId = toPinId;
    if(connectInfo) connectInfo.textContent =`${fromPin.name}->${toPin.name}`;
    if(distanceInput) distanceInput.value = "";
    if(modelcoInput) modelcoInput.value = "Train";
    if(connectModal) connectModal.classList.remove("hidden");
    if(distanceInput) distanceInput.focus();
}

//close
function closeConnetionModel(){
    if(connectModal) connectModal.classList.add("hidden");
    stage.peddingConnectTargetId = null;
    stage.connectFromPinId = null;
    rendersLabel();
}

//
function findPinNearScreen(screenX ,screenY){
    const radius = 18;
    for(let i = stage.pins.length -1; i >= 0; i -=1){
        const pin = stage.pins[i];
        const point = mapToScreen(pin.x ,pin.y);
        if(Math.hypot(screenX - point.x , screenY - point.y) <= radius){
            return pin
        }
    }
    return null;
}





/////////////////////////////////////////////////////////////

//4.

//mengubah angka menjadi format maata uaang
function formatRupiah(amount){
    return new Intl.NumberFormat("id-ID",{
        style : "currency",
        currency : "IDR",
        maximumFractionDigits :0
    }).format(amount);
}

//mengubah durasi jam
function formatDuration(hours){
    const totalMinute = Math.round(hours * 60);
    const h = Math.floor(totalMinute / 60);
    const m = totalMinute % 60;
    if(h === 0) return `${m}m`;
    return `${h}h ${m}m`;
}

function updateRouteValidation(){
    if(!routeFromInput || !routeToInput || !routeSearcBtn)return;
    const name = new Set(stage.pins.map((p)=>p.name));
    const fromVal = routeFromInput.value.trim();
    const toVal = routeToInput.value.trim();
    routeSearcBtn.disabled = !(name.has(fromVal) && name.has(toVal) && fromVal !== toVal)
}

function clearRouteList(){
    if(routeResults) routeResults.innerHTML = "";
    stage.activeRouteConnectionIds = [];
}

function buildRouteGraph() {
    const graph = new Map();
    stage.pins.forEach((p) => graph.set(p.id, [])); // Siapkan daftar tetangga tiap pin

    stage.connection.forEach((con) => {
        const meta = TRANSPORT[con.mode] || TRANSPORT.Train; // Ambil data speed & costPerKm moda
        const edge = {
            connectionId: con.id,
            from: con.fromPinId,
            to: con.toPinId,
            mode: con.mode,
            distanceKm: con.distanceKm,
            durationH: con.distanceKm / meta.speed,         // Rumus waktu tempuh: jarak / kecepatan
            cost: con.distanceKm * meta.costPerKm            // Rumus biaya: jarak * tarif per km
        };

        if (graph.has(con.fromPinId)) graph.get(con.fromPinId).push(edge); // Arah maju
        if (graph.has(con.toPinId)) {
            graph.get(con.toPinId).push({                                 // Arah balik (dua arah)
                ...edge,
                from: con.toPinId,
                to: con.fromPinId
            });
        }
    });

    return graph;
}

function computeRoutes(fromName, toName) {
    const startPin = stage.pins.find((p) => p.name === fromName); // Pin awal
    const endPin = stage.pins.find((p) => p.name === toName);     // Pin tujuan
    if (!startPin || !endPin) return [];

    const graph = buildRouteGraph();
    const results = [];
    const visited = new Set([startPin.id]); // Mencegah kembali ke pin yang sudah dikunjungi di jalur yang sama

    function dfs(currId, edges, totalDur, totalCost) {
        if (results.length >= 200) return; // Batas aman jumlah jalur yang ditelusuri
        if (currId === endPin.id) {          // Sampai di tujuan: simpan salinan jalur
            results.push({ edges: [...edges], totalDur, totalCost });
            return;
        }

        const neighbors = graph.get(currId) || [];
        neighbors.forEach((edge) => {
            if (visited.has(edge.to)) return; // Lewati jika pin tujuan sudah ada di jalur aktif
            visited.add(edge.to);
            edges.push(edge);
            dfs(edge.to, edges, totalDur + edge.durationH, totalCost + edge.cost); // Lanjut telusuri
            edges.pop();            // Backtrack: keluarkan edge terakhir
            visited.delete(edge.to); // Backtrack: lepas status kunjungan pin
        });
    }

    dfs(startPin.id, [], 0, 0);

    const sortKey = routeSortSelect ? routeSortSelect.value : "duration";
    results.sort((a, b) => {
        if (sortKey === "cost") {
            return a.totalCost - b.totalCost || a.totalDuration - b.totalDuration; // Termurah dulu, lalu tercepat
        }
        return a.totalDuration - b.totalDuration || a.totalCost - b.totalCost;     // Tercepat dulu, lalu termurah
    });

    return results.slice(0, 10); // Ambil maksimal 10 rute terbaik
}

// Menampilkan daftar kartu rute di panel samping dan menyorot jalur aktif di canvas
function renderRouteList(routes, fromName, toName) {
    if (!routeResults) return;
    routeResults.innerHTML = "";

    if (routes.length === 0) { // Jika tidak ada jalur yang menghubungkan asal & tujuan
        routeResults.innerHTML = `<p class="hint">No route found between selected pinpoints.</p>`;
        stage.activeRouteConnectionIds = [];
        render();
        return;
    }

    // Otomatis sorot rute pertama (urutan terbaik) saat hasil ditampilkan
    stage.activeRouteConnectionIds = routes[0].edges.map((e) => e.connectionId);
    render();

    routes.forEach((route, idx) => {
        const card = document.createElement("article");
        card.className = idx === 0 ? "result-card active" : "result-card";

        // Saat kartu rute diklik, pindahkan status `.active` dan sorot jalur rute tersebut di canvas
        card.addEventListener("click", () => {
            routeResults.querySelectorAll(".result-card").forEach((el) => el.classList.remove("active"));
            card.classList.add("active");
            stage.activeRouteConnectionIds = route.edges.map((e) => e.connectionId);
            render();
        });

        const title = document.createElement("p");
        title.className = "result-title";
        title.textContent = `Route ${idx + 1}: ${fromName} -> ${toName}`;

        const meta = document.createElement("p");
        meta.className = "result-meta";
        meta.textContent = `Duration: ${formatDuration(route.totalDur)} | Total cost: ${formatRupiah(route.totalCost)}`;

        const list = document.createElement("ol");
        list.className = "steps";
        route.edges.forEach((edge) => { // Rincian tiap segmen perjalanan
            const pFrom = stage.pins.find((p) => p.id === edge.from);
            const pTo = stage.pins.find((p) => p.id === edge.to);
            const li = document.createElement("li");
            li.textContent = `${pFrom ? pFrom.name : "?"} -> ${pTo ? pTo.name : "?"} (${edge.mode}, ${edge.distanceKm} km)`;
            list.appendChild(li);
        });

        card.appendChild(title);
        card.appendChild(meta);
        card.appendChild(list);
        routeResults.appendChild(card);
    });
}






///////////////////////////////////////////////////////////////////////////////////
function setupEvent(){
    window.addEventListener("resize",resizeCanavs);

    canvas.addEventListener("click",(e)=>{
        if(!stage.connectFromPinId) return;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY  - rect.top;
        const targetPin = findPinNearScreen(x,y);
        if(targetPin && targetPin.id !== stage.connectFromPinId){
            openConnectModel(stage.connectFromPinId ,targetPin.id)
        }
    })

    canvas.addEventListener("wheel",(e)=>{
        if(!e.ctrlKey) return;
        e.preventDefault();

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const zom = e.deltaY < 0 ? 1.08 : 0.92;
        zoom(stage.view.scale * zom, x,y);
    },{passive:false});
    
    window.addEventListener("keydown",(e)=>{
        if(e.ctrlKey &&(e.key === "+" || e.key === "=")){
            e.preventDefault();
            zoom(stage.view.scale * 1.08 , stage.pointer.canvasX , stage.pointer.canvasY);
        }
        if(e.ctrlKey && e.key === "-"){
            e.preventDefault();
            zoom(stage.view.scale * 0.92 ,stage.pointer.canvasX,stage.pointer.canvasY);
        }
    });
    canvas.addEventListener("mousedown",(e)=>{
        if(stage.view.scale <= stage.view.minScale + 0.0001) return;
        
        stage.pointer.panning = true;
        stage.pointer.lastX = e.clientX;
        stage.pointer.lastY = e.clientY;
        canvas.style.cursor = "grabbing";
    });
    canvas.addEventListener("mousemove",(e)=>{
        const rect = canvas.getBoundingClientRect();
        stage.pointer.canvasX = e.clientX - rect.left;
        stage.pointer.canvasY = e.clientY - rect.top
    });
    window.addEventListener("mousemove",(e)=>{
        if(!stage.pointer.panning) return;

        const x = e.clientX - stage.pointer.lastX;
        const y = e.clientY - stage.pointer.lastY;

        stage.pointer.lastX = e.clientX;
        stage.pointer.lastY = e.clientY;

        stage.view.offsetX += x;
        stage.view.offsetY += y;
        clamViewOffice();
        render();
    });
    window.addEventListener("mouseup",(e)=>{
        stage.pointer.panning = false;
        canvas.style.cursor = "crosshair";
    });


    canvas.addEventListener("dblclick",(e)=>{
        e.preventDefault();
        handleDoubleClik(e);
    });
    if(pinFrom){
        pinFrom.addEventListener("submit",(e)=>{
            e.preventDefault();
            if(!stage.peddingPinMapPos) return;
            addPin(pinNameInput.value ,stage.peddingPinMapPos);
            closeBtn();            
        })
    }

    if(cancelPinBtn){
        cancelPinBtn.addEventListener("click",closeBtn);
    };
    if(closePinBtn){
        closePinBtn.addEventListener("click",closeBtn)
    }

    if(connectForm){
        connectForm.addEventListener("submit",(e)=>{
            e.preventDefault();
            const distanceKm = Number(distanceInput.value);
            if(!Number.isFinite(distanceKm) || distanceKm <=0)return;
            if(!stage.connectFromPinId || !stage.peddingConnectTargetId) return;
            addConection(stage.connectFromPinId,stage.peddingConnectTargetId, modelcoInput.value ,distanceKm);
            closeConnetionModel();
        });

    }

    if (cancelConnectBtn) cancelConnectBtn.addEventListener("click", closeConnetionModel);
        if (closeConnectBtn) closeConnectBtn.addEventListener("click", closeConnetionModel);

    [routeFromInput, routeToInput].forEach((input) => {
    if (input) input.addEventListener("input", updateRouteValidation);
    });

    if (routeSortSelect) {
        routeSortSelect.addEventListener("change", () => {
            if (!routeSearcBtn || routeSearcBtn.disabled) return;
            const fromName = routeFromInput.value.trim();
            const toName = routeToInput.value.trim();
            renderRouteList(computeRoutes(fromName, toName), fromName, toName);
        });
    }

    if (routeSearcBtn) {
        routeSearcBtn.addEventListener("click", () => {
            const fromName = routeFromInput.value.trim();
            const toName = routeToInput.value.trim();
            renderRouteList(computeRoutes(fromName, toName), fromName, toName);
        });
    }
}

function init(){
    loadState();
    setupEvent();
    Promise.all([
        new Promise((resolve)=>{
            if(pinImage.complete) resolve();
            pinImage.onload = resolve
        }), 
        new Promise((resolve)=>{
            if(mapImage.complete)resolve();
            mapImage.onload = resolve;
        })
    ]).then(()=>{
        resizeCanavs();
        stage.pointer.canvasX = canvas.width / 2;
        stage.pointer.canvasY = canvas.height /2;
        updateRouteValidation()
        render();
    })
}
init();