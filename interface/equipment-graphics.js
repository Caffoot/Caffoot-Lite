// Original Caffoot #608 artwork from Review 05 Final. Keep the connector factory local.
(() => {
    function portIcon(type = 'RJ45') {
        const namespace = 'http://www.w3.org/2000/svg';
        const icon = document.createElementNS(namespace, 'svg');
        icon.setAttribute('viewBox', '0 0 30 27');
        icon.setAttribute('aria-hidden', 'true');
        const path = (tag, properties) => {
            const node = document.createElementNS(namespace, tag);
            for (const [key, value] of Object.entries(properties)) node.setAttribute(key, value);
            icon.append(node);
        };
        path('rect', {x: '2', y: '2', width: '26', height: '23', rx: '2', class: 'documented-port-face'});
        if (/^(?:Q?SFP)/i.test(type)) {
            path('rect', {x:'5', y:'6', width:'20', height:'14', fill:'#15191e'});
            path('path', {d:'M8 10H22M10 16H20', stroke:'#b1bdc9', 'stroke-width':'2'});
        } else if (type && /(?:RJ.?45|ETHERNET)/i.test(type)) {
            path('path', {d: 'M6 6H24V18H19V22H11V18H6Z', fill: '#15191e'});
            path('path', {d: 'M9 6V11M12 6V11M15 6V11M18 6V11M21 6V11', stroke: '#b8a779', 'stroke-width': '1.3'});
        } else {
            path('rect', {x:'6', y:'6', width:'18', height:'15', rx:'2', fill:'#242c37'});
        }
        return icon;
    }

// Equipment silhouettes translated from the original equipment approval sources in PR #604 and issues #235/#313.
// Only approved geometry is rendered. Saved names, counts and connections remain in the existing labelled controls.
(() => {
    'use strict';

    const art = Object.create(null);
    const shape = (width, height, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" color="#c4cbd3" aria-hidden="true">${body}</svg>`;

    function rackArtworkScale(rackUnits) {
        // These are overview illustrations, not a scale drawing of the rack elevation.
        return rackUnits > 1 ? 1 + Math.log2(rackUnits) / 4 : 1;
    }

    // Keep the approved silhouette at its default proportions when height is unknown.
    function rackChassis(width, height, body, rackUnits) {
        const scale = rackArtworkScale(rackUnits);
        if (scale === 1) return shape(width, height, body);
        return shape(width, height * scale, `<g transform="scale(1 ${scale})">${body}</g>`);
    }

    // Approval 7846756910.
    art["workstation"] = () => {
        const width = 340;
        const height = 210;
        let body = '';
        body += "<ellipse cx=\"169\" cy=\"174\" rx=\"122\" ry=\"7\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"53\" y=\"32\" width=\"161\" height=\"112\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"60\" y=\"39\" width=\"147\" height=\"94\" rx=\"2\" fill=\"#17232e\"/><path d=\"M61 40 H155 L61 119 Z\" fill=\"#ffffff\" opacity=\".035\"/><circle cx=\"134\" cy=\"138\" r=\"1.8\" fill=\"#70c6a0\"/><rect x=\"126\" y=\"144\" width=\"16\" height=\"20\" fill=\"#647487\"/><rect x=\"101\" y=\"164\" width=\"66\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"230\" y=\"30\" width=\"57\" height=\"139\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"236\" y=\"36\" width=\"45\" height=\"127\" rx=\"2\" fill=\"#222d38\"/><circle cx=\"258.5\" cy=\"51\" r=\"5\" fill=\"#46596a\" stroke=\"#8291a1\"/><circle cx=\"258.5\" cy=\"51\" r=\"1.7\" fill=\"#70c6a0\"/><rect x=\"243\" y=\"66\" width=\"31\" height=\"4\" rx=\"1\" fill=\"#111b24\"/><rect x=\"243\" y=\"76\" width=\"31\" height=\"4\" rx=\"1\" fill=\"#111b24\"/>";
        (Array.from({length:8})).forEach((_, i) => {
            body += "<rect x=\"243\" y=";
            body += '"' + (108+i*6) + '"';
            body += " width=\"31\" height=\"2\" rx=\"1\" fill=\"#526170\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7846774886.
    art["laptop"] = () => {
        const width = 340;
        const height = 210;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"174\" rx=\"127\" ry=\"7\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"70\" y=\"24\" width=\"200\" height=\"126\" rx=\"7\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"77\" y=\"34\" width=\"186\" height=\"107\" rx=\"2\" fill=\"#17232e\"/><path d=\"M78 35 H185 L78 133 Z\" fill=\"#ffffff\" opacity=\".035\"/><circle cx=\"170\" cy=\"29\" r=\"1.8\" fill=\"#8795a5\"/><path d=\"M70 149 H270 L299 166 Q299 173 287 173 H53 Q41 173 41 166 Z\" fill=\"#647487\" stroke=\"#8291a1\"/><path d=\"M83 152 H257 L270 160 H70 Z\" fill=\"#303b48\"/>";
        (Array.from({length:16})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (84+i*11) + '"';
            body += " y=\"153\" width=\"8\" height=\"4\" rx=\"1\" fill=\"#526170\"/>";
        });
        body += "<rect x=\"147\" y=\"162\" width=\"46\" height=\"5\" rx=\"2\" fill=\"#435466\"/>";
        return shape(width, height, body);
    };

    // Approval 7846802966.
    art["server-tower"] = () => {
        const width = 340;
        const height = 215;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"190\" rx=\"80\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"111\" y=\"12\" width=\"118\" height=\"171\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"118\" y=\"19\" width=\"104\" height=\"157\" rx=\"3\" fill=\"#222d38\"/><circle cx=\"207\" cy=\"31\" r=\"5\" fill=\"#46596a\" stroke=\"#8291a1\"/><circle cx=\"207\" cy=\"31\" r=\"2\" fill=\"#70c6a0\"/>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<rect x=\"127\" y=";
            body += '"' + (44+i*22) + '"';
            body += " width=\"86\" height=\"18\" rx=\"2\" fill=\"#394958\" stroke=\"#647487\"/><rect x=\"134\" y=";
            body += '"' + (49+i*22) + '"';
            body += " width=\"57\" height=\"8\" rx=\"1\" fill=\"#222d38\"/><circle cx=\"204\" cy=";
            body += '"' + (53+i*22) + '"';
            body += " r=\"2\" fill=\"#70c6a0\"/>";
        });
        (Array.from({length:6})).forEach((_, i) => {
            body += "<rect x=\"128\" y=";
            body += '"' + (138+i*5) + '"';
            body += " width=\"84\" height=\"2\" rx=\"1\" fill=\"#526170\"/>";
        });
        body += "<rect x=\"122\" y=\"183\" width=\"22\" height=\"5\" rx=\"1\" fill=\"#647487\"/><rect x=\"196\" y=\"183\" width=\"22\" height=\"5\" rx=\"1\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7846802966.
    art["server-rack"] = (rackUnits = 0) => {
        const width = 340;
        const height = 125;
        let body = '';
        body += "<rect x=\"16\" y=\"26\" width=\"308\" height=\"62\" rx=\"3\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"6\" y=\"28\" width=\"14\" height=\"58\" rx=\"2\" fill=\"#647487\" stroke=\"#8291a1\"/><rect x=\"320\" y=\"28\" width=\"14\" height=\"58\" rx=\"2\" fill=\"#647487\" stroke=\"#8291a1\"/>";
        ([13,327]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"36\" r=\"3\" fill=\"#17232e\"/><circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"78\" r=\"3\" fill=\"#17232e\"/>";
        });
        (Array.from({length:8})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (29+i*29) + '"';
            body += " y=\"34\" width=\"25\" height=\"46\" rx=\"2\" fill=\"#394958\" stroke=\"#647487\"/><rect x=";
            body += '"' + (34+i*29) + '"';
            body += " y=\"39\" width=\"15\" height=\"28\" rx=\"1\" fill=\"#222d38\"/><circle cx=";
            body += '"' + (41.5+i*29) + '"';
            body += " cy=\"74\" r=\"1.8\" fill=\"#70c6a0\"/>";
        });
        (Array.from({length:7})).forEach((_, i) => {
            body += "<rect x=\"269\" y=";
            body += '"' + (35+i*5) + '"';
            body += " width=\"37\" height=\"2\" rx=\"1\" fill=\"#526170\"/>";
        });
        body += "<circle cx=\"299\" cy=\"74\" r=\"4\" fill=\"#46596a\" stroke=\"#8291a1\"/><circle cx=\"299\" cy=\"74\" r=\"1.5\" fill=\"#70c6a0\"/>";
        return rackChassis(width, height, body, rackUnits);
    };

    // Approval 7846818168.
    art["nas-desktop"] = () => {
        const width = 340;
        const height = 200;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"175\" rx=\"105\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"72\" y=\"24\" width=\"196\" height=\"145\" rx=\"8\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"80\" y=\"32\" width=\"180\" height=\"129\" rx=\"4\" fill=\"#222d38\"/>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (88+i*35) + '"';
            body += " y=\"40\" width=\"29\" height=\"112\" rx=\"3\" fill=\"#394958\" stroke=\"#647487\"/><rect x=";
            body += '"' + (93+i*35) + '"';
            body += " y=\"48\" width=\"19\" height=\"78\" rx=\"2\" fill=\"#26323e\"/><rect x=";
            body += '"' + (94+i*35) + '"';
            body += " y=\"132\" width=\"17\" height=\"5\" rx=\"2\" fill=\"#647487\"/><circle cx=";
            body += '"' + (102.5+i*35) + '"';
            body += " cy=\"144\" r=\"2\" fill=\"#70c6a0\"/>";
        });
        body += "<circle cx=\"244\" cy=\"47\" r=\"5\" fill=\"#46596a\" stroke=\"#8291a1\"/>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<circle cx=\"244\" cy=";
            body += '"' + (65+i*12) + '"';
            body += " r=\"2\" fill=\"#70c6a0\"/>";
        });
        body += "<rect x=\"236\" y=\"137\" width=\"15\" height=\"7\" rx=\"1\" fill=\"#17232e\" stroke=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7846818168.
    art["nas-rack"] = () => {
        const width = 340;
        const height = 135;
        let body = '';
        body += "<rect x=\"16\" y=\"20\" width=\"308\" height=\"82\" rx=\"3\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/>";
        ([6,320]).forEach((x) => {
            body += "<rect x=";
            body += '"' + (x) + '"';
            body += " y=\"22\" width=\"14\" height=\"78\" rx=\"2\" fill=\"#647487\" stroke=\"#8291a1\"/><circle cx=";
            body += '"' + (x+7) + '"';
            body += " cy=\"30\" r=\"3\" fill=\"#17232e\"/><circle cx=";
            body += '"' + (x+7) + '"';
            body += " cy=\"92\" r=\"3\" fill=\"#17232e\"/>";
        });
        (Array.from({length:12})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (28+(i%6)*43) + '"';
            body += " y=";
            body += '"' + (28+Math.floor(i/6)*34) + '"';
            body += " width=\"38\" height=\"29\" rx=\"2\" fill=\"#394958\" stroke=\"#647487\"/><rect x=";
            body += '"' + (33+(i%6)*43) + '"';
            body += " y=";
            body += '"' + (34+Math.floor(i/6)*34) + '"';
            body += " width=\"21\" height=\"17\" rx=\"1\" fill=\"#222d38\"/><circle cx=";
            body += '"' + (59+(i%6)*43) + '"';
            body += " cy=";
            body += '"' + (48+Math.floor(i/6)*34) + '"';
            body += " r=\"1.8\" fill=\"#70c6a0\"/>";
        });
        body += "<circle cx=\"305\" cy=\"35\" r=\"4\" fill=\"#46596a\" stroke=\"#8291a1\"/><circle cx=\"305\" cy=\"35\" r=\"1.5\" fill=\"#70c6a0\"/>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<rect x=\"296\" y=";
            body += '"' + (54+i*8) + '"';
            body += " width=\"17\" height=\"3\" rx=\"1\" fill=\"#526170\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7846831576.
    art["nvr-desktop"] = () => {
        const width = 340;
        const height = 160;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"129\" rx=\"142\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M30 57 L49 33 H291 L310 57 Z\" fill=\"#465666\" stroke=\"#8291a1\"/><rect x=\"30\" y=\"57\" width=\"280\" height=\"65\" rx=\"4\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"38\" y=\"65\" width=\"264\" height=\"49\" rx=\"2\" fill=\"#222d38\"/><rect x=\"49\" y=\"75\" width=\"88\" height=\"27\" rx=\"3\" fill=\"#17232e\" stroke=\"#526170\"/>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (57+i*18) + '"';
            body += " y=\"82\" width=\"13\" height=\"13\" rx=\"1\" fill=\"#344858\" stroke=\"#647487\"/>";
        });
        body += "<text x=\"168\" y=\"92\" text-anchor=\"middle\" font-size=\"12\" font-weight=\"600\" fill=\"#aab7c4\">NVR</text>";
        (Array.from({length:3})).forEach((_, i) => {
            body += "<circle cx=";
            body += '"' + (214+i*13) + '"';
            body += " cy=\"88\" r=\"2\" fill=\"#70c6a0\"/>";
        });
        body += "<rect x=\"253\" y=\"84\" width=\"15\" height=\"8\" rx=\"1\" fill=\"#17232e\" stroke=\"#647487\"/><circle cx=\"286\" cy=\"88\" r=\"6\" fill=\"#46596a\" stroke=\"#8291a1\"/><rect x=\"43\" y=\"122\" width=\"26\" height=\"5\" rx=\"1\" fill=\"#647487\"/><rect x=\"271\" y=\"122\" width=\"26\" height=\"5\" rx=\"1\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7846831576.
    art["nvr-rack"] = () => {
        const width = 340;
        const height = 125;
        let body = '';
        body += "<rect x=\"16\" y=\"25\" width=\"308\" height=\"65\" rx=\"3\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/>";
        ([6,320]).forEach((x) => {
            body += "<rect x=";
            body += '"' + (x) + '"';
            body += " y=\"27\" width=\"14\" height=\"61\" rx=\"2\" fill=\"#647487\" stroke=\"#8291a1\"/><circle cx=";
            body += '"' + (x+7) + '"';
            body += " cy=\"35\" r=\"3\" fill=\"#17232e\"/><circle cx=";
            body += '"' + (x+7) + '"';
            body += " cy=\"80\" r=\"3\" fill=\"#17232e\"/>";
        });
        body += "<rect x=\"28\" y=\"34\" width=\"284\" height=\"47\" rx=\"2\" fill=\"#222d38\"/><rect x=\"37\" y=\"42\" width=\"95\" height=\"31\" rx=\"3\" fill=\"#17232e\" stroke=\"#526170\"/>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (45+i*20) + '"';
            body += " y=\"49\" width=\"15\" height=\"17\" rx=\"1\" fill=\"#344858\" stroke=\"#647487\"/>";
        });
        body += "<text x=\"170\" y=\"62\" text-anchor=\"middle\" font-size=\"13\" font-weight=\"600\" fill=\"#aab7c4\">NVR</text>";
        (Array.from({length:5})).forEach((_, i) => {
            body += "<rect x=\"206\" y=";
            body += '"' + (42+i*7) + '"';
            body += " width=\"49\" height=\"3\" rx=\"1\" fill=\"#526170\"/>";
        });
        body += "<circle cx=\"268\" cy=\"49\" r=\"2\" fill=\"#70c6a0\"/><circle cx=\"280\" cy=\"49\" r=\"2\" fill=\"#70c6a0\"/><rect x=\"263\" y=\"63\" width=\"16\" height=\"8\" rx=\"1\" fill=\"#17232e\" stroke=\"#647487\"/><circle cx=\"299\" cy=\"57\" r=\"6\" fill=\"#46596a\" stroke=\"#8291a1\"/>";
        return shape(width, height, body);
    };

    // Approval 7846847702.
    art["camera-bullet"] = () => {
        const width = 200;
        const height = 165;
        let body = '';
        body += "<ellipse cx=\"100\" cy=\"140\" rx=\"67\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"25\" y=\"65\" width=\"12\" height=\"65\" rx=\"4\" fill=\"#647487\" stroke=\"#8291a1\"/><path d=\"M37 104 H59 L83 78\" fill=\"none\" stroke=\"#647487\" stroke-width=\"12\" stroke-linecap=\"round\"/><g transform=\"rotate(15 110 65)\"><rect x=\"55\" y=\"39\" width=\"109\" height=\"52\" rx=\"8\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M51 36 H168 V47 H51 Z\" fill=\"#647487\" stroke=\"#8291a1\"/><ellipse cx=\"160\" cy=\"65\" rx=\"19\" ry=\"26\" fill=\"#222d38\" stroke=\"#8291a1\"/><ellipse cx=\"160\" cy=\"65\" rx=\"12\" ry=\"17\" fill=\"#101b25\" stroke=\"#526170\"/><ellipse cx=\"160\" cy=\"65\" rx=\"6\" ry=\"9\" fill=\"#34566c\"/><circle cx=\"158\" cy=\"61\" r=\"2.5\" fill=\"#8eb7ce\"/></g>";
        return shape(width, height, body);
    };

    // Approval 7846847702.
    art["camera-dome"] = () => {
        const width = 200;
        const height = 165;
        let body = '';
        body += "<ellipse cx=\"100\" cy=\"139\" rx=\"65\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"35\" y=\"33\" width=\"130\" height=\"20\" rx=\"7\" fill=\"#647487\" stroke=\"#8291a1\"/><path d=\"M43 53 H157 V72 Q157 126 100 132 Q43 126 43 72 Z\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M53 75 Q100 49 147 75 Q147 119 100 123 Q53 119 53 75\" fill=\"#17232e\" stroke=\"#526170\"/><circle cx=\"112\" cy=\"92\" r=\"22\" fill=\"#222d38\" stroke=\"#647487\"/><circle cx=\"112\" cy=\"92\" r=\"14\" fill=\"#101b25\"/><circle cx=\"112\" cy=\"92\" r=\"8\" fill=\"#34566c\"/><circle cx=\"108\" cy=\"88\" r=\"3\" fill=\"#8eb7ce\"/><path d=\"M61 78 Q83 64 105 67\" stroke=\"#ffffff\" opacity=\".15\" stroke-width=\"4\" fill=\"none\" stroke-linecap=\"round\"/>";
        return shape(width, height, body);
    };

    // Approval 7846847702.
    art["camera-turret"] = () => {
        const width = 200;
        const height = 165;
        let body = '';
        body += "<ellipse cx=\"100\" cy=\"139\" rx=\"65\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"39\" y=\"30\" width=\"122\" height=\"22\" rx=\"6\" fill=\"#647487\" stroke=\"#8291a1\"/><path d=\"M47 52 H153 L163 86 Q163 129 100 134 Q37 129 37 86 Z\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><circle cx=\"105\" cy=\"91\" r=\"40\" fill=\"#465666\" stroke=\"#8291a1\"/><g transform=\"rotate(-12 105 91)\"><rect x=\"77\" y=\"64\" width=\"56\" height=\"54\" rx=\"17\" fill=\"#17232e\"/><circle cx=\"98\" cy=\"91\" r=\"17\" fill=\"#101b25\" stroke=\"#647487\"/><circle cx=\"98\" cy=\"91\" r=\"9\" fill=\"#34566c\"/><circle cx=\"95\" cy=\"87\" r=\"3\" fill=\"#8eb7ce\"/><circle cx=\"122\" cy=\"91\" r=\"6\" fill=\"#526170\"/></g>";
        return shape(width, height, body);
    };

    // Approval 7846847702.
    art["camera-ptz"] = () => {
        const width = 200;
        const height = 165;
        let body = '';
        body += "<ellipse cx=\"100\" cy=\"150\" rx=\"65\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"57\" y=\"12\" width=\"86\" height=\"14\" rx=\"4\" fill=\"#647487\" stroke=\"#8291a1\"/><rect x=\"86\" y=\"26\" width=\"28\" height=\"22\" fill=\"#465666\"/><rect x=\"48\" y=\"47\" width=\"104\" height=\"43\" rx=\"8\" fill=\"#303b48\" stroke=\"#8291a1\"/><path d=\"M55 85 H145 V104 Q145 144 100 145 Q55 144 55 104 Z\" fill=\"#222d38\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"74\" y=\"91\" width=\"52\" height=\"42\" rx=\"12\" fill=\"#17232e\"/><circle cx=\"100\" cy=\"112\" r=\"18\" fill=\"#101b25\" stroke=\"#647487\"/><circle cx=\"100\" cy=\"112\" r=\"10\" fill=\"#34566c\"/><circle cx=\"96\" cy=\"108\" r=\"3\" fill=\"#8eb7ce\"/><path d=\"M60 77 H140\" stroke=\"#647487\" stroke-width=\"2\"/>";
        return shape(width, height, body);
    };

    // Approval 7846871297.
    art["camera-desk"] = () => {
        const width = 340;
        const height = 200;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"174\" rx=\"74\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"110\" y=\"153\" width=\"120\" height=\"17\" rx=\"8\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"158\" y=\"120\" width=\"24\" height=\"36\" rx=\"6\" fill=\"#647487\" stroke=\"#8291a1\"/><circle cx=\"170\" cy=\"119\" r=\"15\" fill=\"#465666\" stroke=\"#8291a1\"/><rect x=\"119\" y=\"23\" width=\"102\" height=\"108\" rx=\"35\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"128\" y=\"33\" width=\"84\" height=\"86\" rx=\"28\" fill=\"#222d38\"/><circle cx=\"170\" cy=\"73\" r=\"30\" fill=\"#17232e\" stroke=\"#647487\"/>";
        (Array.from({length:8})).forEach((_, i) => {
            body += "<circle cx=";
            body += '"' + (170+24*Math.cos(i*Math.PI/4)) + '"';
            body += " cy=";
            body += '"' + (73+24*Math.sin(i*Math.PI/4)) + '"';
            body += " r=\"2.4\" fill=\"#647487\"/>";
        });
        body += "<circle cx=\"170\" cy=\"73\" r=\"18\" fill=\"#101b25\" stroke=\"#526170\"/><circle cx=\"170\" cy=\"73\" r=\"11\" fill=\"#34566c\"/><circle cx=\"166\" cy=\"69\" r=\"4\" fill=\"#8eb7ce\"/><circle cx=\"170\" cy=\"110\" r=\"2\" fill=\"#70c6a0\"/>";
        return shape(width, height, body);
    };

    // Approval 7846871297.
    art["virtual-machine"] = () => {
        const width = 340;
        const height = 200;
        let body = '';
        body += "<rect x=\"78\" y=\"18\" width=\"184\" height=\"155\" rx=\"12\" fill=\"#647487\" fillOpacity=\".06\" stroke=\"#8291a1\" stroke-width=\"1.5\" stroke-dasharray=\"6 4\"/><path d=\"M170 36 L233 70 L170 104 L107 70 Z\" fill=\"#52677c\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M107 70 L170 104 V151 L107 117 Z\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M170 104 L233 70 V117 L170 151 Z\" fill=\"#3d5062\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><text x=\"139\" y=\"115\" font-size=\"20\" font-weight=\"600\" text-anchor=\"middle\" fill=\"#dce5ed\" transform=\"rotate(29 139 115)\">VM</text><path d=\"M184 113 L219 94 M184 123 L219 104 M184 133 L219 114\" stroke=\"#8291a1\" stroke-width=\"2\" stroke-linecap=\"round\"/>";
        return shape(width, height, body);
    };

    // Approval 7846951063.
    art["ap-ceiling"] = () => {
        const width = 200;
        const height = 170;
        let body = '';
        body += "<ellipse cx=\"100\" cy=\"119\" rx=\"77\" ry=\"34\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M23 76 V96 C23 143 177 143 177 96 V76\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><ellipse cx=\"100\" cy=\"76\" rx=\"77\" ry=\"43\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><ellipse cx=\"100\" cy=\"76\" rx=\"66\" ry=\"34\" fill=\"#394958\" stroke=\"#647487\"/><ellipse cx=\"100\" cy=\"76\" rx=\"29\" ry=\"15\" fill=\"none\" stroke=\"#647487\" stroke-width=\"2\"/><ellipse cx=\"100\" cy=\"76\" rx=\"19\" ry=\"9\" fill=\"none\" stroke=\"#70c6a0\" stroke-width=\"2\"/><circle cx=\"100\" cy=\"76\" r=\"3\" fill=\"#70c6a0\"/>";
        return shape(width, height, body);
    };

    // Approval 7846951063.
    art["ap-wall"] = () => {
        const width = 200;
        const height = 170;
        let body = '';
        body += "<rect x=\"43\" y=\"19\" width=\"114\" height=\"133\" rx=\"12\" fill=\"#647487\" opacity=\".3\" stroke=\"#8291a1\"/><rect x=\"50\" y=\"24\" width=\"100\" height=\"124\" rx=\"15\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"57\" y=\"31\" width=\"86\" height=\"109\" rx=\"11\" fill=\"#394958\" stroke=\"#647487\"/><g fill=\"none\" stroke=\"#8291a1\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M77 78 Q100 55 123 78 M85 87 Q100 72 115 87 M93 96 Q100 89 107 96\"/></g><circle cx=\"100\" cy=\"104\" r=\"3\" fill=\"#8291a1\"/><rect x=\"91\" y=\"127\" width=\"18\" height=\"3\" rx=\"1.5\" fill=\"#70c6a0\"/>";
        return shape(width, height, body);
    };

    // Approval 7846951063.
    art["ap-pole"] = () => {
        const width = 200;
        const height = 170;
        let body = '';
        body += "<rect x=\"84\" y=\"7\" width=\"25\" height=\"155\" rx=\"7\" fill=\"#647487\" stroke=\"#8291a1\"/>";
        ([53,115]).forEach((y) => {
            body += "<rect x=\"76\" y=";
            body += '"' + (y) + '"';
            body += " width=\"42\" height=\"10\" rx=\"3\" fill=\"#465666\" stroke=\"#8291a1\"/>";
        });
        body += "<rect x=\"96\" y=\"35\" width=\"57\" height=\"108\" rx=\"9\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"102\" y=\"42\" width=\"45\" height=\"94\" rx=\"5\" fill=\"#394958\"/><path d=\"M110 35 V12 M139 35 V12\" stroke=\"#8291a1\" stroke-width=\"6\" stroke-linecap=\"round\"/><g fill=\"none\" stroke=\"#8291a1\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M111 78 Q124 65 137 78 M115 85 Q124 76 133 85 M120 92 Q124 88 128 92\"/></g><circle cx=\"124\" cy=\"98\" r=\"2\" fill=\"#8291a1\"/><circle cx=\"124\" cy=\"125\" r=\"2.5\" fill=\"#70c6a0\"/>";
        return shape(width, height, body);
    };

    // Approval 7846951063.
    art["ap-desk"] = () => {
        const width = 200;
        const height = 170;
        let body = '';
        body += "<ellipse cx=\"100\" cy=\"145\" rx=\"85\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M33 102 V28 M167 102 V28\" stroke=\"#303b48\" stroke-width=\"9\" stroke-linecap=\"round\"/><path d=\"M33 30 V77 M167 30 V77\" stroke=\"#647487\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M20 108 L38 87 H162 L180 108 Z\" fill=\"#465666\" stroke=\"#8291a1\"/><rect x=\"20\" y=\"108\" width=\"160\" height=\"32\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"27\" y=\"114\" width=\"146\" height=\"19\" rx=\"2\" fill=\"#222d38\"/>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<circle cx=";
            body += '"' + (40+i*12) + '"';
            body += " cy=\"123\" r=\"2\" fill=\"#70c6a0\"/>";
        });
        (Array.from({length:7})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (111+i*7) + '"';
            body += " y=\"119\" width=\"3\" height=\"9\" rx=\"1\" fill=\"#526170\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7846979274.
    art["controller-rack"] = (rackUnits = 0) => {
        const width = 360;
        const height = 140;
        let body = '';
        body += "<ellipse cx=\"180\" cy=\"108\" rx=\"166\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"8\" y=\"44\" width=\"25\" height=\"58\" rx=\"3\" fill=\"#647487\" stroke=\"#8291a1\"/><rect x=\"327\" y=\"44\" width=\"25\" height=\"58\" rx=\"3\" fill=\"#647487\" stroke=\"#8291a1\"/>";
        ([18,342]).forEach((x) => {
            ([53,93]).forEach((y) => {
                body += "<circle cx=";
                body += '"' + (x) + '"';
                body += " cy=";
                body += '"' + (y) + '"';
                body += " r=\"3.5\" fill=\"#17232e\" stroke=\"#8291a1\"/>";
            });
        });
        body += "<rect x=\"29\" y=\"39\" width=\"302\" height=\"64\" rx=\"4\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"36\" y=\"46\" width=\"288\" height=\"50\" rx=\"2\" fill=\"#222d38\"/><g stroke=\"#8291a1\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"><path d=\"M46 66 Q62 50 78 66 M51 72 Q62 61 73 72 M57 78 Q62 73 67 78\"/></g><circle cx=\"62\" cy=\"83\" r=\"2\" fill=\"#8291a1\"/><text x=\"91\" y=\"65\" font-size=\"9\" font-weight=\"600\" fill=\"#dce5ed\">WIRELESS LAN</text><text x=\"91\" y=\"77\" font-size=\"9\" fill=\"#dce5ed\">CONTROLLER</text>";
        (Array.from({length:3})).forEach((_, i) => {
            body += "<circle cx=";
            body += '"' + (95+i*12) + '"';
            body += " cy=\"87\" r=\"2\" fill=\"#70c6a0\"/>";
        });
        (Array.from({length:9})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (184+i*6) + '"';
            body += " y=\"56\" width=\"3\" height=\"30\" rx=\"1.5\" fill=\"#526170\"/>";
        });
        body += "<rect x=\"253\" y=\"55\" width=\"61\" height=\"30\" rx=\"3\" fill=\"#17232e\" stroke=\"#526170\"/><circle cx=\"265\" cy=\"70\" r=\"4\" fill=\"#647487\"/><path d=\"M279 65 H305 M279 71 H305 M279 77 H296\" stroke=\"#647487\" stroke-width=\"2\"/>";
        return rackChassis(width, height, body, rackUnits);
    };

    // Approval 7846979274.
    art["controller-desktop"] = () => {
        const width = 360;
        const height = 160;
        let body = '';
        body += "<ellipse cx=\"180\" cy=\"128\" rx=\"134\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M49 65 L79 39 H281 L311 65 Z\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"49\" y=\"65\" width=\"262\" height=\"55\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"57\" y=\"72\" width=\"246\" height=\"41\" rx=\"3\" fill=\"#222d38\"/><rect x=\"66\" y=\"120\" width=\"27\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"267\" y=\"120\" width=\"27\" height=\"5\" rx=\"2\" fill=\"#647487\"/><g stroke=\"#8291a1\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"><path d=\"M69 88 Q83 74 97 88 M74 94 Q83 85 92 94 M79 100 Q83 96 87 100\"/></g><circle cx=\"83\" cy=\"105\" r=\"1.8\" fill=\"#8291a1\"/><text x=\"109\" y=\"88\" font-size=\"9\" font-weight=\"600\" fill=\"#dce5ed\">WIRELESS LAN</text><text x=\"109\" y=\"100\" font-size=\"9\" fill=\"#dce5ed\">CONTROLLER</text>";
        (Array.from({length:3})).forEach((_, i) => {
            body += "<circle cx=";
            body += '"' + (112+i*12) + '"';
            body += " cy=\"107\" r=\"1.8\" fill=\"#70c6a0\"/>";
        });
        (Array.from({length:12})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (213+i*6) + '"';
            body += " y=\"82\" width=\"3\" height=\"20\" rx=\"1.5\" fill=\"#526170\"/>";
        });
        (Array.from({length:12})).forEach((_, i) => {
            body += "<path d=";
            body += '"' + (`M${103+i*13} 46 l-9 11`) + '"';
            body += " stroke=\"#647487\" stroke-width=\"2\" stroke-linecap=\"round\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7846995924.
    art["tablet"] = () => {
        const width = 340;
        const height = 230;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"205\" rx=\"77\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"98\" y=\"9\" width=\"144\" height=\"190\" rx=\"13\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"104\" y=\"15\" width=\"132\" height=\"178\" rx=\"9\" fill=\"#111b24\" stroke=\"#526170\"/><rect x=\"112\" y=\"26\" width=\"116\" height=\"156\" rx=\"4\" fill=\"#17232e\"/><path d=\"M112 30 H218 L112 154 Z\" fill=\"#ffffff\" opacity=\".045\"/><circle cx=\"170\" cy=\"20\" r=\"2.4\" fill=\"#647487\"/><circle cx=\"170\" cy=\"20\" r=\"1\" fill=\"#17232e\"/><rect x=\"153\" y=\"186\" width=\"34\" height=\"2.5\" rx=\"1.25\" fill=\"#647487\"/><rect x=\"242\" y=\"35\" width=\"2.5\" height=\"13\" rx=\"1\" fill=\"#647487\"/><rect x=\"242\" y=\"56\" width=\"2.5\" height=\"21\" rx=\"1\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847019336.
    art["printer-desktop"] = () => {
        const width = 340;
        const height = 200;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"172\" rx=\"115\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M65 72 L91 43 H249 L275 72 Z\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M113 61 L124 49 H216 L227 61 Z\" fill=\"#17232e\" stroke=\"#647487\"/><rect x=\"65\" y=\"72\" width=\"210\" height=\"92\" rx=\"7\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"75\" y=\"80\" width=\"190\" height=\"37\" rx=\"4\" fill=\"#394958\"/><rect x=\"92\" y=\"94\" width=\"115\" height=\"13\" rx=\"3\" fill=\"#111b24\" stroke=\"#647487\"/><path d=\"M103 100 H196 L208 126 H91 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/>";
        ([109,116]).forEach((y) => {
            body += "<path d=";
            body += '"' + (`M110 ${y} H187`) + '"';
            body += " stroke=\"#a3afba\" stroke-width=\"1.5\"/>";
        });
        body += "<rect x=\"224\" y=\"85\" width=\"31\" height=\"16\" rx=\"3\" fill=\"#17232e\" stroke=\"#647487\"/><circle cx=\"239\" cy=\"109\" r=\"3\" fill=\"#70c6a0\"/><rect x=\"78\" y=\"135\" width=\"184\" height=\"21\" rx=\"3\" fill=\"#222d38\" stroke=\"#647487\"/><rect x=\"146\" y=\"140\" width=\"48\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"82\" y=\"164\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"233\" y=\"164\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847019336.
    art["printer-floor"] = () => {
        const width = 340;
        const height = 265;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"238\" rx=\"106\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"91\" y=\"22\" width=\"158\" height=\"22\" rx=\"5\" fill=\"#465666\" stroke=\"#8291a1\"/><path d=\"M109 22 L123 12 H218 L233 22 Z\" fill=\"#647487\" stroke=\"#8291a1\"/><rect x=\"78\" y=\"44\" width=\"184\" height=\"38\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"208\" y=\"49\" width=\"43\" height=\"23\" rx=\"3\" fill=\"#17232e\" stroke=\"#647487\"/><rect x=\"213\" y=\"53\" width=\"25\" height=\"12\" rx=\"1\" fill=\"#34566c\"/><circle cx=\"244\" cy=\"59\" r=\"2.5\" fill=\"#70c6a0\"/><rect x=\"87\" y=\"82\" width=\"166\" height=\"145\" rx=\"4\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"98\" y=\"88\" width=\"144\" height=\"39\" rx=\"3\" fill=\"#17232e\" stroke=\"#647487\"/><path d=\"M114 109 H218 L229 123 H103 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><path d=\"M122 115 H209\" stroke=\"#a3afba\" stroke-width=\"1.5\"/>";
        ([133,163,193]).forEach((y) => {
            body += "<rect x=\"98\" y=";
            body += '"' + (y) + '"';
            body += " width=\"144\" height=\"25\" rx=\"3\" fill=\"#394958\" stroke=\"#647487\"/><rect x=\"147\" y=";
            body += '"' + (y+7) + '"';
            body += " width=\"46\" height=\"5\" rx=\"2\" fill=\"#17232e\"/>";
        });
        body += "<rect x=\"83\" y=\"222\" width=\"174\" height=\"9\" rx=\"3\" fill=\"#222d38\" stroke=\"#647487\"/>";
        ([102,238]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"233\" r=\"5\" fill=\"#303b48\" stroke=\"#8291a1\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7847048352.
    art["scanner-flatbed"] = () => {
        const width = 240;
        const height = 190;
        let body = '';
        body += "<ellipse cx=\"120\" cy=\"158\" rx=\"99\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M25 110 L59 46 H181 L215 110 Z\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M40 104 L66 54 H174 L200 104 Z\" fill=\"#394958\" stroke=\"#647487\"/><path d=\"M52 97 L73 62 H167 L188 97 Z\" fill=\"#303b48\" stroke=\"#647487\"/><rect x=\"25\" y=\"110\" width=\"190\" height=\"39\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"33\" y=\"117\" width=\"174\" height=\"24\" rx=\"3\" fill=\"#222d38\"/><rect x=\"166\" y=\"125\" width=\"17\" height=\"7\" rx=\"2\" fill=\"#647487\"/><circle cx=\"193\" cy=\"128.5\" r=\"3\" fill=\"#70c6a0\"/><rect x=\"39\" y=\"149\" width=\"24\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"177\" y=\"149\" width=\"24\" height=\"5\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847048352.
    art["scanner-sheet-fed"] = () => {
        const width = 240;
        const height = 190;
        let body = '';
        body += "<ellipse cx=\"120\" cy=\"158\" rx=\"91\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M58 87 L43 20 H197 L182 87 Z\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M75 73 L63 9 H177 L165 73 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/>";
        ([23,33,43,53]).forEach((y) => {
            body += "<path d=";
            body += '"' + (`M83 ${y} H157`) + '"';
            body += " stroke=\"#a3afba\" stroke-width=\"1.5\"/>";
        });
        body += "<rect x=\"36\" y=\"70\" width=\"168\" height=\"79\" rx=\"9\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"44\" y=\"78\" width=\"152\" height=\"29\" rx=\"4\" fill=\"#394958\"/><rect x=\"59\" y=\"112\" width=\"122\" height=\"13\" rx=\"3\" fill=\"#111b24\" stroke=\"#647487\"/><path d=\"M70 119 H170 L194 153 H46 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><circle cx=\"184\" cy=\"91\" r=\"3\" fill=\"#70c6a0\"/><rect x=\"165\" y=\"85\" width=\"10\" height=\"12\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847048352.
    art["scanner-flatbed-with-feeder"] = () => {
        const width = 240;
        const height = 190;
        let body = '';
        body += "<ellipse cx=\"120\" cy=\"159\" rx=\"99\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M25 110 L59 53 H181 L215 110 Z\" fill=\"#465666\" stroke=\"#8291a1\"/><path d=\"M55 76 L72 27 H175 L193 76 Z\" fill=\"#394958\" stroke=\"#8291a1\"/><path d=\"M81 42 L75 10 H160 L167 42 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><rect x=\"49\" y=\"55\" width=\"150\" height=\"35\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\"/><rect x=\"64\" y=\"65\" width=\"110\" height=\"10\" rx=\"3\" fill=\"#17232e\"/><path d=\"M76 70 H162 L174 94 H64 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><rect x=\"25\" y=\"110\" width=\"190\" height=\"39\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"33\" y=\"117\" width=\"174\" height=\"24\" rx=\"3\" fill=\"#222d38\"/><rect x=\"166\" y=\"125\" width=\"17\" height=\"7\" rx=\"2\" fill=\"#647487\"/><circle cx=\"193\" cy=\"128.5\" r=\"3\" fill=\"#70c6a0\"/><rect x=\"39\" y=\"149\" width=\"24\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"177\" y=\"149\" width=\"24\" height=\"5\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847048352.
    art["scanner-portable"] = () => {
        const width = 240;
        const height = 190;
        let body = '';
        body += "<ellipse cx=\"120\" cy=\"159\" rx=\"104\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M66 99 L57 22 H183 L174 99 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/>";
        ([38,48,58,68]).forEach((y) => {
            body += "<path d=";
            body += '"' + (`M77 ${y} H163`) + '"';
            body += " stroke=\"#a3afba\" stroke-width=\"1.5\"/>";
        });
        body += "<path d=\"M16 99 L31 83 H209 L224 99 Z\" fill=\"#465666\" stroke=\"#8291a1\"/><rect x=\"16\" y=\"99\" width=\"208\" height=\"31\" rx=\"6\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"25\" y=\"105\" width=\"190\" height=\"18\" rx=\"3\" fill=\"#222d38\"/><rect x=\"43\" y=\"110\" width=\"154\" height=\"6\" rx=\"2\" fill=\"#111b24\" stroke=\"#647487\"/><path d=\"M62 115 H178 L190 151 H50 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><circle cx=\"207\" cy=\"114\" r=\"2.5\" fill=\"#70c6a0\"/>";
        return shape(width, height, body);
    };

    // Approval 7847074239.
    art["mfp-desktop"] = () => {
        const width = 340;
        const height = 235;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"207\" rx=\"118\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"76\" y=\"47\" width=\"188\" height=\"35\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M76 47 L96 27 H244 L264 47 Z\" fill=\"#465666\" stroke=\"#8291a1\"/><path d=\"M111 27 L125 13 H218 L232 27 Z\" fill=\"#647487\" stroke=\"#8291a1\"/><path d=\"M124 22 L119 5 H208 L218 22 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><rect x=\"89\" y=\"54\" width=\"162\" height=\"5\" rx=\"2\" fill=\"#17232e\"/><rect x=\"67\" y=\"82\" width=\"206\" height=\"29\" rx=\"4\" fill=\"#394958\" stroke=\"#8291a1\"/><rect x=\"202\" y=\"88\" width=\"58\" height=\"17\" rx=\"3\" fill=\"#17232e\" stroke=\"#647487\"/><rect x=\"208\" y=\"91\" width=\"31\" height=\"11\" rx=\"1\" fill=\"#34566c\"/><circle cx=\"250\" cy=\"96\" r=\"3\" fill=\"#70c6a0\"/><rect x=\"67\" y=\"111\" width=\"206\" height=\"88\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"79\" y=\"119\" width=\"182\" height=\"38\" rx=\"3\" fill=\"#17232e\" stroke=\"#647487\"/><path d=\"M108 135 H223 L237 153 H94 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><path d=\"M115 141 H216 M111 147 H220\" stroke=\"#a3afba\" stroke-width=\"1.5\"/><rect x=\"79\" y=\"166\" width=\"182\" height=\"25\" rx=\"3\" fill=\"#394958\" stroke=\"#647487\"/><rect x=\"145\" y=\"174\" width=\"50\" height=\"5\" rx=\"2\" fill=\"#17232e\"/><rect x=\"81\" y=\"199\" width=\"26\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"233\" y=\"199\" width=\"26\" height=\"5\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847074239.
    art["mfp-floor"] = () => {
        const width = 340;
        const height = 310;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"281\" rx=\"108\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"86\" y=\"46\" width=\"168\" height=\"30\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M86 46 L103 27 H237 L254 46 Z\" fill=\"#465666\" stroke=\"#8291a1\"/><path d=\"M112 27 L125 15 H218 L232 27 Z\" fill=\"#647487\" stroke=\"#8291a1\"/><path d=\"M127 21 L122 4 H209 L217 21 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><rect x=\"99\" y=\"54\" width=\"142\" height=\"5\" rx=\"2\" fill=\"#17232e\"/><rect x=\"77\" y=\"76\" width=\"186\" height=\"37\" rx=\"5\" fill=\"#394958\" stroke=\"#8291a1\"/><path d=\"M211 77 L219 61 H275 L280 91 H211 Z\" fill=\"#303b48\" stroke=\"#8291a1\"/><rect x=\"223\" y=\"66\" width=\"43\" height=\"18\" rx=\"2\" fill=\"#34566c\" stroke=\"#647487\"/><circle cx=\"273\" cy=\"84\" r=\"2.5\" fill=\"#70c6a0\"/><rect x=\"86\" y=\"113\" width=\"168\" height=\"156\" rx=\"4\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"97\" y=\"120\" width=\"146\" height=\"43\" rx=\"3\" fill=\"#17232e\" stroke=\"#647487\"/><path d=\"M115 139 H219 L230 158 H104 Z\" fill=\"#dce5ed\" stroke=\"#8291a1\"/><path d=\"M121 145 H213 M117 151 H217\" stroke=\"#a3afba\" stroke-width=\"1.5\"/>";
        ([171,201,231]).forEach((y) => {
            body += "<rect x=\"97\" y=";
            body += '"' + (y) + '"';
            body += " width=\"146\" height=\"25\" rx=\"3\" fill=\"#394958\" stroke=\"#647487\"/><rect x=\"147\" y=";
            body += '"' + (y+8) + '"';
            body += " width=\"46\" height=\"5\" rx=\"2\" fill=\"#17232e\"/>";
        });
        body += "<rect x=\"82\" y=\"265\" width=\"176\" height=\"9\" rx=\"3\" fill=\"#222d38\" stroke=\"#647487\"/>";
        ([102,238]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"277\" r=\"5\" fill=\"#303b48\" stroke=\"#8291a1\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7847154449.
    art["ip-phone"] = () => {
        const width = 340;
        const height = 245;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"216\" rx=\"119\" ry=\"7\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M72 39 H248 L278 188 Q279 202 265 204 H63 Q50 202 54 188 Z\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><path d=\"M84 48 H238 L260 190 H70 Z\" fill=\"#394958\" stroke=\"#647487\"/><rect x=\"132\" y=\"58\" width=\"104\" height=\"49\" rx=\"5\" fill=\"#17232e\" stroke=\"#8291a1\"/><rect x=\"139\" y=\"65\" width=\"90\" height=\"35\" rx=\"2\" fill=\"#34566c\"/><text x=\"184\" y=\"86\" text-anchor=\"middle\" font-size=\"12\" font-weight=\"600\" fill=\"#dce5ed\">IP PHONE</text>";
        (Array.from({length:4})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (135+i*26) + '"';
            body += " y=\"113\" width=\"22\" height=\"9\" rx=\"2\" fill=\"#647487\"/>";
        });
        (["1","2","3","4","5","6","7","8","9","*","0","#"]).forEach((key, i) => {
            body += "<rect x=";
            body += '"' + (140+(i%3)*28) + '"';
            body += " y=";
            body += '"' + (131+Math.floor(i/3)*15) + '"';
            body += " width=\"23\" height=\"12\" rx=\"3\" fill=\"#222d38\" stroke=\"#647487\"/><text x=";
            body += '"' + (151.5+(i%3)*28) + '"';
            body += " y=";
            body += '"' + (140+Math.floor(i/3)*15) + '"';
            body += " text-anchor=\"middle\" font-size=\"9\" fill=\"#dce5ed\">";
            body += (key);
            body += "</text>";
        });
        body += "<circle cx=\"244\" cy=\"138\" r=\"10\" fill=\"#222d38\" stroke=\"#8291a1\"/><circle cx=\"244\" cy=\"138\" r=\"4\" fill=\"#647487\"/><rect x=\"233\" y=\"158\" width=\"22\" height=\"10\" rx=\"3\" fill=\"#222d38\" stroke=\"#647487\"/><circle cx=\"244\" cy=\"163\" r=\"2.5\" fill=\"#70c6a0\"/><path d=\"M85 31 Q60 30 56 53 L49 81 Q47 94 64 99 L77 101 L71 144 L58 145 Q44 145 43 159 L43 186 Q43 207 65 209 L89 209 Q108 208 111 189 L123 55 Q125 32 103 31 Z\" fill=\"#222d38\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"64\" y=\"44\" width=\"43\" height=\"32\" rx=\"9\" fill=\"#303b48\"/><rect x=\"55\" y=\"166\" width=\"43\" height=\"31\" rx=\"9\" fill=\"#303b48\"/>";
        (Array.from({length:5})).forEach((_, i) => {
            body += "<path d=";
            body += '"' + (`M74 ${51+i*4} H98 M65 ${173+i*4} H89`) + '"';
            body += " stroke=\"#526170\" stroke-width=\"1.5\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7847173696.
    art["print-server"] = () => {
        const width = 340;
        const height = 190;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"155\" rx=\"113\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M62 83 L91 48 H249 L278 83 Z\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"62\" y=\"83\" width=\"216\" height=\"64\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"70\" y=\"91\" width=\"200\" height=\"48\" rx=\"3\" fill=\"#222d38\"/>";
        (Array.from({length:10})).forEach((_, i) => {
            body += "<path d=";
            body += '"' + (`M${109+i*13} 57 l-12 15`) + '"';
            body += " stroke=\"#647487\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>";
        });
        body += "<rect x=\"82\" y=\"104\" width=\"32\" height=\"19\" rx=\"3\" fill=\"#465666\" stroke=\"#8291a1\"/><rect x=\"88\" y=\"96\" width=\"20\" height=\"13\" rx=\"1\" fill=\"#dce5ed\"/><rect x=\"88\" y=\"116\" width=\"20\" height=\"13\" rx=\"1\" fill=\"#dce5ed\"/><path d=\"M92 120 H104 M92 124 H104\" stroke=\"#8291a1\"/><text x=\"128\" y=\"109\" font-size=\"11\" font-weight=\"600\" fill=\"#dce5ed\">PRINT SERVER</text>";
        (Array.from({length:3})).forEach((_, i) => {
            body += "<circle cx=";
            body += '"' + (133+i*15) + '"';
            body += " cy=\"124\" r=\"2.5\" fill=\"#70c6a0\"/>";
        });
        (Array.from({length:6})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (226+i*6) + '"';
            body += " y=\"102\" width=\"3\" height=\"26\" rx=\"1\" fill=\"#526170\"/>";
        });
        body += "<rect x=\"78\" y=\"147\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"237\" y=\"147\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847201802.
    art["tape-drive-desktop"] = () => {
        const width = 340;
        const height = 195;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"161\" rx=\"113\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M65 77 L96 42 H244 L275 77 Z\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"65\" y=\"77\" width=\"210\" height=\"76\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"73\" y=\"85\" width=\"194\" height=\"60\" rx=\"3\" fill=\"#222d38\"/><rect x=\"84\" y=\"96\" width=\"132\" height=\"33\" rx=\"4\" fill=\"#111b24\" stroke=\"#647487\"/><rect x=\"91\" y=\"103\" width=\"118\" height=\"19\" rx=\"2\" fill=\"#394958\" stroke=\"#8291a1\"/><path d=\"M99 108 H201\" stroke=\"#647487\" stroke-width=\"2\"/><rect x=\"229\" y=\"97\" width=\"24\" height=\"17\" rx=\"2\" fill=\"#17232e\" stroke=\"#647487\"/><rect x=\"236\" y=\"102\" width=\"10\" height=\"7\" rx=\"1\" fill=\"#70c6a0\" opacity=\".7\"/><circle cx=\"234\" cy=\"124\" r=\"2.5\" fill=\"#70c6a0\"/><rect x=\"242\" y=\"120\" width=\"11\" height=\"9\" rx=\"2\" fill=\"#647487\"/><text x=\"150\" y=\"139\" text-anchor=\"middle\" font-size=\"8\" font-weight=\"600\" fill=\"#dce5ed\">TAPE DRIVE</text><rect x=\"80\" y=\"153\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"235\" y=\"153\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847201802.
    art["tape-drive-rack"] = (rackUnits = 0) => {
        const width = 360;
        const height = 160;
        let body = '';
        body += "<ellipse cx=\"180\" cy=\"121\" rx=\"166\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"8\" y=\"43\" width=\"25\" height=\"70\" rx=\"3\" fill=\"#647487\" stroke=\"#8291a1\"/><rect x=\"327\" y=\"43\" width=\"25\" height=\"70\" rx=\"3\" fill=\"#647487\" stroke=\"#8291a1\"/>";
        ([18,342]).forEach((x) => {
            ([52,104]).forEach((y) => {
                body += "<circle cx=";
                body += '"' + (x) + '"';
                body += " cy=";
                body += '"' + (y) + '"';
                body += " r=\"3.5\" fill=\"#17232e\" stroke=\"#8291a1\"/>";
            });
        });
        body += "<rect x=\"29\" y=\"38\" width=\"302\" height=\"77\" rx=\"4\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"36\" y=\"45\" width=\"288\" height=\"63\" rx=\"2\" fill=\"#222d38\"/><rect x=\"48\" y=\"57\" width=\"167\" height=\"39\" rx=\"4\" fill=\"#111b24\" stroke=\"#647487\"/><rect x=\"55\" y=\"64\" width=\"153\" height=\"25\" rx=\"2\" fill=\"#394958\" stroke=\"#8291a1\"/><path d=\"M64 70 H199\" stroke=\"#647487\" stroke-width=\"2\"/><rect x=\"230\" y=\"57\" width=\"47\" height=\"22\" rx=\"3\" fill=\"#17232e\" stroke=\"#647487\"/><rect x=\"238\" y=\"63\" width=\"30\" height=\"10\" rx=\"1\" fill=\"#34566c\"/><circle cx=\"235\" cy=\"91\" r=\"2.5\" fill=\"#70c6a0\"/><rect x=\"258\" y=\"85\" width=\"19\" height=\"12\" rx=\"2\" fill=\"#647487\"/>";
        (Array.from({length:5})).forEach((_, i) => {
            body += "<rect x=";
            body += '"' + (288+i*6) + '"';
            body += " y=\"57\" width=\"3\" height=\"39\" rx=\"1\" fill=\"#526170\"/>";
        });
        return rackChassis(width, height, body, rackUnits);
    };

    // Approval 7847231952.
    art["generic-standalone"] = () => {
        const width = 340;
        const height = 195;
        let body = '';
        body += "<ellipse cx=\"170\" cy=\"161\" rx=\"113\" ry=\"6\" fill=\"#8795a5\" opacity=\".12\"/><path d=\"M64 76 L96 39 H244 L276 76 Z\" fill=\"#465666\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"64\" y=\"76\" width=\"212\" height=\"77\" rx=\"5\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"72\" y=\"84\" width=\"196\" height=\"61\" rx=\"3\" fill=\"#222d38\"/><g stroke=\"#8291a1\" stroke-width=\"1.7\" stroke-linejoin=\"round\" fill=\"none\"><path d=\"M170 94 L191 105 V127 L170 138 L149 127 V105 Z\"/><path d=\"M149 105 L170 116 L191 105 M170 116 V138\"/></g><rect x=\"79\" y=\"153\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/><rect x=\"236\" y=\"153\" width=\"25\" height=\"5\" rx=\"2\" fill=\"#647487\"/>";
        return shape(width, height, body);
    };

    // Approval 7847231952.
    art["generic-rack"] = (rackUnits = 0) => {
        const width = 360;
        const height = 160;
        let body = '';
        body += "<ellipse cx=\"180\" cy=\"121\" rx=\"166\" ry=\"5\" fill=\"#8795a5\" opacity=\".12\"/><rect x=\"8\" y=\"43\" width=\"25\" height=\"70\" rx=\"3\" fill=\"#647487\" stroke=\"#8291a1\"/><rect x=\"327\" y=\"43\" width=\"25\" height=\"70\" rx=\"3\" fill=\"#647487\" stroke=\"#8291a1\"/>";
        ([18,342]).forEach((x) => {
            ([52,104]).forEach((y) => {
                body += "<circle cx=";
                body += '"' + (x) + '"';
                body += " cy=";
                body += '"' + (y) + '"';
                body += " r=\"3.5\" fill=\"#17232e\" stroke=\"#8291a1\"/>";
            });
        });
        body += "<rect x=\"29\" y=\"38\" width=\"302\" height=\"77\" rx=\"4\" fill=\"#303b48\" stroke=\"#8291a1\" stroke-width=\"1.5\"/><rect x=\"36\" y=\"45\" width=\"288\" height=\"63\" rx=\"2\" fill=\"#222d38\"/><g stroke=\"#8291a1\" stroke-width=\"1.7\" stroke-linejoin=\"round\" fill=\"none\"><path d=\"M180 54 L201 65 V87 L180 98 L159 87 V65 Z\"/><path d=\"M159 65 L180 76 L201 65 M180 76 V98\"/></g>";
        return rackChassis(width, height, body, rackUnits);
    };

    // Approval 7847231952.
    art["generic-unknown"] = () => {
        const width = 340;
        const height = 180;
        let body = '';
        body += "<g stroke=\"#8291a1\" stroke-width=\"1.5\" stroke-linejoin=\"round\"><path d=\"M170 14 L235 49 L170 84 L105 49 Z\" fill=\"#465666\"/><path d=\"M105 49 L170 84 V153 L105 118 Z\" fill=\"#303b48\"/><path d=\"M170 84 L235 49 V118 L170 153 Z\" fill=\"#222d38\"/></g>";
        return shape(width, height, body);
    };

    // Approval 7845745097.
    art["patch-24"] = () => {
        const width = 740;
        const height = 86;
        let body = '';
        body += "<rect x=\"2\" y=\"7\" width=\"736\" height=\"72\" rx=\"3\" fill=\"#30363d\" stroke=\"#747c84\"/>";
        ([12,728]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"22\" r=\"3\" fill=\"#a0a6ac\"/><circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"64\" r=\"3\" fill=\"#a0a6ac\"/>";
        });
        (Array.from({length:24},(_,i)=>i)).forEach((i) => {
            body += "<g transform=";
            body += '"' + (`translate(${24+i*29},24)`) + '"' + ' data-art-port="' + (i + 1) + '"';
            body += "><rect width=\"24\" height=\"29\" rx=\"2\" fill=\"#a4aab0\"/><path d=\"M3 3 H21 V19 H16 V24 H8 V19 H3 Z\" fill=\"#14181c\"/>";
            (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                body += "<path d=";
                body += '"' + (`M${5+j*2} 4 v5`) + '"';
                body += " stroke=\"#c9ad64\" stroke-width=\"0.8\"/>";
            });
            body += "<text x=\"12\" y=\"-6\" font-size=\"10\" fill=\"#ffffff\" text-anchor=\"middle\">";
            body += (i+1);
            body += "</text></g>";
        });
        return shape(width, height, body);
    };

    // Approval 7845745097.
    art["patch-48"] = () => {
        const width = 740;
        const height = 122;
        let body = '';
        body += "<rect x=\"2\" y=\"3\" width=\"736\" height=\"116\" rx=\"3\" fill=\"#30363d\" stroke=\"#747c84\"/>";
        ([12,728]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"19\" r=\"3\" fill=\"#a0a6ac\"/><circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"103\" r=\"3\" fill=\"#a0a6ac\"/>";
        });
        (Array.from({length:48},(_,i)=>i)).forEach((i) => {
            body += "<g transform=";
            body += '"' + (`translate(${24+(i%24)*29},${i<24?23:78})`) + '"' + ' data-art-port="' + (i + 1) + '"';
            body += "><rect width=\"24\" height=\"29\" rx=\"2\" fill=\"#a4aab0\"/><path d=\"M3 3 H21 V19 H16 V24 H8 V19 H3 Z\" fill=\"#14181c\"/>";
            (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                body += "<path d=";
                body += '"' + (`M${5+j*2} 4 v5`) + '"';
                body += " stroke=\"#c9ad64\" stroke-width=\"0.8\"/>";
            });
            body += "<text x=\"12\" y=\"-6\" font-size=\"10\" fill=\"#ffffff\" text-anchor=\"middle\">";
            body += (i+1);
            body += "</text></g>";
        });
        return shape(width, height, body);
    };

    // Approval 7846014138.
    art["switch-compact"] = (count) => {
        const width = 740;
        const height = 108;
        let body = '';
        body += "<g transform=";
        body += '"' + (`translate(${(740-(130+count*44))/2},0)`) + '"';
        body += "><rect x=\"12\" y=\"91\" width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=";
        body += '"' + (94+count*44) + '"';
        body += " y=\"91\" width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=\"0\" y=\"7\" width=";
        body += '"' + (130+count*44) + '"';
        body += " height=\"85\" rx=\"5\" fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"6\" y=\"15\" width=";
        body += '"' + (118+count*44) + '"';
        body += " height=\"69\" rx=\"3\" fill=\"#20262d\"/><text x=\"17\" y=\"32\" font-size=\"9\" font-weight=\"bold\" fill=\"#e0e5e9\">NETWORK</text><text x=\"17\" y=\"43\" font-size=\"9\" font-weight=\"bold\" fill=\"#e0e5e9\">SWITCH</text><rect x=\"18\" y=\"57\" width=\"7\" height=\"5\" rx=\"1\" fill=\"#68777b\"/><text x=\"30\" y=\"62\" font-size=\"8\" fill=\"#aeb7c1\">PWR</text><rect x=\"87\" y=\"23\" width=";
        body += '"' + (count*44+8) + '"';
        body += " height=\"54\" rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        (Array.from({length:count},(_,i)=>i)).forEach((i) => {
            body += "<g transform=";
            body += '"' + (`translate(${94+i*44},36)`) + '"' + ' data-art-port="' + (i + 1) + '"';
            body += "><rect width=\"35\" height=\"32\" rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=\"M5 4H30V21H23V28H12V21H5Z\" fill=\"#0d1217\"/>";
            (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                body += "<path d=";
                body += '"' + (`M${8+j*2.7} 5v6`) + '"';
                body += " stroke=\"#c9ad64\" stroke-width=\"1\"/>";
            });
            body += "<rect x=\"2\" y=\"-5\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><rect x=\"27\" y=\"-5\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><text x=\"17.5\" y=\"-5\" font-size=\"10\" fill=\"#fff\" text-anchor=\"middle\">";
            body += (i+1);
            body += "</text></g>";
        });
        body += "</g>";
        return shape(width, height, body);
    };

    // Approval 7845983579.
    art["switch-rack-16"] = () => {
        const width = 740;
        const height = 115;
        let body = '';
        body += "<rect x=\"2\" y=\"3\" width=\"736\" height=\"109\" rx=\"3\" fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"21\" y=\"9\" width=\"698\" height=\"97\" rx=\"2\" fill=\"#20262d\"/>";
        ([12,728]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"18\" r=\"3\" fill=\"#a0a6ac\"/><circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"97\" r=\"3\" fill=\"#a0a6ac\"/>";
        });
        body += "<text x=\"36\" y=\"29\" fill=\"#e0e5e9\" font-size=\"12\" font-weight=\"bold\">NETWORK SWITCH</text>";
        (["PWR","SYS"]).forEach((label, i) => {
            body += "<rect x=\"36\" y=";
            body += '"' + (43+i*16) + '"';
            body += " width=\"7\" height=\"5\" rx=\"1\" fill=\"#68777b\"/><text x=\"49\" y=";
            body += '"' + (48+i*16) + '"';
            body += " font-size=\"8\" fill=\"#aeb7c1\">";
            body += (label);
            body += "</text>";
        });
        (Array.from({length:2},(_,i)=>i)).forEach((bank) => {
            body += "<rect x=";
            body += '"' + (216+bank*157) + '"';
            body += " y=\"15\" width=\"148\" height=\"84\" rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        });
        (Array.from({length:8},(_,i)=>i)).forEach((i) => {
            ([0,1]).forEach((r) => {
                body += "<g transform=";
                body += '"' + (`translate(${222+i*35+Math.floor(i/4)*17},${r===0?29:60})`) + '"' + ' data-art-port="' + (i * 2 + r + 1) + '"';
                body += "><rect width=\"29\" height=\"28\" rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=";
                body += '"' + (r===0?"M4 4H25V18H20V24H9V18H4Z":"M4 24H25V10H20V4H9V10H4Z") + '"';
                body += " fill=\"#0d1217\"/>";
                (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                    body += "<path d=";
                    body += '"' + (`M${7+j*2} ${r===0?5:23}v${r===0?5:-5}`) + '"';
                    body += " stroke=\"#c9ad64\" stroke-width=\"0.8\"/>";
                });
                body += "<rect x=\"2\" y=";
                body += '"' + (r===0?-4:30) + '"';
                body += " width=\"5\" height=\"2.5\" fill=\"#6b787d\"/><text x=\"15\" y=";
                body += '"' + (r===0?-5:39) + '"';
                body += " font-size=\"9\" fill=\"#fff\" text-anchor=\"middle\">";
                body += (i*2+r+1);
                body += "</text></g>";
            });
        });
        (Array.from({length:8},(_,i)=>i)).forEach((i) => {
            body += "<rect x=";
            body += '"' + (636+i*6) + '"';
            body += " y=\"30\" width=\"3\" height=\"54\" rx=\"1\" fill=\"#10151a\"/>";
        });
        return shape(width, height, body);
    };

    // Approval 7845983579.
    art["switch-rack-24"] = () => {
        const width = 740;
        const height = 115;
        let body = '';
        body += "<rect x=\"2\" y=\"3\" width=\"736\" height=\"109\" rx=\"3\" fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"21\" y=\"9\" width=\"698\" height=\"97\" rx=\"2\" fill=\"#20262d\"/>";
        ([12,728]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"18\" r=\"3\" fill=\"#a0a6ac\"/><circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"97\" r=\"3\" fill=\"#a0a6ac\"/>";
        });
        body += "<text x=\"36\" y=\"29\" fill=\"#e0e5e9\" font-size=\"12\" font-weight=\"bold\">NETWORK SWITCH</text>";
        (["PWR","SYS"]).forEach((label, i) => {
            body += "<rect x=\"36\" y=";
            body += '"' + (43+i*16) + '"';
            body += " width=\"7\" height=\"5\" rx=\"1\" fill=\"#68777b\"/><text x=\"49\" y=";
            body += '"' + (48+i*16) + '"';
            body += " font-size=\"8\" fill=\"#aeb7c1\">";
            body += (label);
            body += "</text>";
        });
        (Array.from({length:3},(_,i)=>i)).forEach((bank) => {
            body += "<rect x=";
            body += '"' + (207+bank*157) + '"';
            body += " y=\"15\" width=\"148\" height=\"84\" rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        });
        (Array.from({length:12},(_,i)=>i)).forEach((i) => {
            ([0,1]).forEach((r) => {
                body += "<g transform=";
                body += '"' + (`translate(${213+i*35+Math.floor(i/4)*17},${r===0?29:60})`) + '"' + ' data-art-port="' + (i * 2 + r + 1) + '"';
                body += "><rect width=\"29\" height=\"28\" rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=";
                body += '"' + (r===0?"M4 4H25V18H20V24H9V18H4Z":"M4 24H25V10H20V4H9V10H4Z") + '"';
                body += " fill=\"#0d1217\"/>";
                (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                    body += "<path d=";
                    body += '"' + (`M${7+j*2} ${r===0?5:23}v${r===0?5:-5}`) + '"';
                    body += " stroke=\"#c9ad64\" stroke-width=\"0.8\"/>";
                });
                body += "<rect x=\"2\" y=";
                body += '"' + (r===0?-4:30) + '"';
                body += " width=\"5\" height=\"2.5\" fill=\"#6b787d\"/><text x=\"15\" y=";
                body += '"' + (r===0?-5:39) + '"';
                body += " font-size=\"9\" fill=\"#fff\" text-anchor=\"middle\">";
                body += (i*2+r+1);
                body += "</text></g>";
            });
        });
        return shape(width, height, body);
    };

    // Approval 7846096834.
    art["rack-48"] = (device, count = 48, offset = 0) => {
        const width = 960;
        const height = 126;
        let body = '';
        body += "<rect x=\"2\" y=\"3\" width=\"956\" height=\"120\" rx=";
        body += '"' + (device==="Network Switch"?3:4) + '"';
        body += " fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"17\" y=\"9\" width=\"926\" height=\"108\" rx=";
        body += '"' + (device==="Network Switch"?2:3) + '"';
        body += " fill=\"#20262d\"/>";
        ([9,951]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"18\" r=\"2.5\" fill=\"#a0a6ac\"/><circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"108\" r=\"2.5\" fill=\"#a0a6ac\"/>";
        });
        body += "<text x=\"29\" y=\"24\" font-size=\"11\" font-weight=\"bold\" fill=\"#e0e5e9\">";
        body += (device.toUpperCase());
        body += "</text>";
        (["PWR","SYS"]).forEach((label, i) => {
            body += "<rect x=";
            body += '"' + (825+i*54) + '"';
            body += " y=\"16\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#68777b\"/><text x=";
            body += '"' + (835+i*54) + '"';
            body += " y=\"21\" font-size=\"8\" fill=\"#aeb7c1\">";
            body += (label);
            body += "</text>";
        });
        if (device!=="Firewall") {
            (Array.from({length:6},(_,i)=>i)).forEach((bank) => {
                body += "<rect x=";
                body += '"' + (26+bank*152) + '"';
                body += " y=\"31\" width=\"148\" height=\"80\" rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
            });
        } else {
            body += "<rect x=\"26\" y=\"31\" width=\"908\" height=\"80\" rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        }
        (Array.from({length:Math.ceil(count / 2)},(_,i)=>i)).forEach((i) => {
            ([0,1]).forEach((r) => {
                if (i * 2 + r >= count) return;
                body += "<g transform=";
                body += '"' + (`translate(${32+i*35+Math.floor(i/4)*12},${r===0?45:76})`) + '"' + ' data-art-port="' + (offset + i * 2 + r + 1) + '"';
                body += "><rect width=\"29\" height=\"26\" rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=";
                body += '"' + (r===0?"M4 3H25V17H20V23H9V17H4Z":"M4 23H25V9H20V3H9V9H4Z") + '"';
                body += " fill=\"#0d1217\"/>";
                (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                    body += "<path d=";
                    body += '"' + (`M${7+j*2} ${r===0?4:22}v${r===0?5:-5}`) + '"';
                    body += " stroke=\"#c9ad64\" stroke-width=\".8\"/>";
                });
                body += "<rect x=\"2\" y=";
                body += '"' + (r===0?-4:28) + '"';
                body += " width=\"5\" height=\"2.5\" fill=\"#6b787d\"/><text x=\"15\" y=";
                body += '"' + (r===0?-5:37) + '"';
                body += " font-size=\"11\" fill=\"#fff\" text-anchor=\"middle\">";
                body += (offset + i * 2 + r + 1);
                body += "</text></g>";
            });
        });
        return shape(width, height, body);
    };

    // Approval 7846396112.
    art["rack-24"] = (device) => {
        const width = 960;
        const height = 126;
        let body = '';
        body += "<rect x=\"2\" y=\"3\" width=\"956\" height=\"120\" rx=\"4\" fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"17\" y=\"9\" width=\"926\" height=\"108\" rx=\"3\" fill=\"#20262d\"/>";
        ([9,951]).forEach((x) => {
            body += "<circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"18\" r=\"2.5\" fill=\"#a0a6ac\"/><circle cx=";
            body += '"' + (x) + '"';
            body += " cy=\"108\" r=\"2.5\" fill=\"#a0a6ac\"/>";
        });
        if (device==="Firewall") {
            body += "<path d=\"M38 25H57V39Q57 48 47.5 54Q38 48 38 39Z\" fill=\"none\" stroke=\"#aeb7c1\" stroke-width=\"1.5\"/>";
        }
        body += "<text x=";
        body += '"' + (device==="Firewall"?67:38) + '"';
        body += " y=\"40\" font-size=\"14\" font-weight=\"bold\" fill=\"#e0e5e9\">";
        body += (device.toUpperCase());
        body += "</text>";
        (["PWR","SYS"]).forEach((label, i) => {
            body += "<rect x=";
            body += '"' + (38+i*55) + '"';
            body += " y=\"70\" width=\"7\" height=\"5\" rx=\"1\" fill=\"#68777b\"/><text x=";
            body += '"' + (49+i*55) + '"';
            body += " y=\"75\" font-size=\"9\" fill=\"#aeb7c1\">";
            body += (label);
            body += "</text>";
        });
        if (device==="Router") {
            ([0,1,2]).forEach((bank) => {
                body += "<rect x=";
                body += '"' + (218+bank*204) + '"';
                body += " y=\"16\" width=\"196\" height=\"94\" rx=\"3\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
            });
        } else {
            body += "<rect x=\"218\" y=\"16\" width=\"604\" height=\"94\" rx=\"3\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        }
        (Array.from({length:12},(_,i)=>i)).forEach((i) => {
            ([0,1]).forEach((r) => {
                body += "<g transform=";
                body += '"' + (`translate(${229+i*47+Math.floor(i/4)*16},${r===0?32:68})`) + '"' + ' data-art-port="' + (i * 2 + r + 1) + '"';
                body += "><rect width=\"37\" height=\"30\" rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=";
                body += '"' + (r===0?"M5 4H32V19H25V26H12V19H5Z":"M5 26H32V11H25V4H12V11H5Z") + '"';
                body += " fill=\"#0d1217\"/>";
                (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                    body += "<path d=";
                    body += '"' + (`M${8+j*3} ${r===0?5:25}v${r===0?6:-6}`) + '"';
                    body += " stroke=\"#c9ad64\" stroke-width=\"1\"/>";
                });
                body += "<rect x=\"2\" y=";
                body += '"' + (r===0?-5:32) + '"';
                body += " width=\"6\" height=\"3\" fill=\"#6b787d\"/><text x=\"18.5\" y=";
                body += '"' + (r===0?-5:40) + '"';
                body += " font-size=\"12\" fill=\"#fff\" text-anchor=\"middle\">";
                body += (i*2+r+1);
                body += "</text></g>";
            });
        });
        if (device==="Router") {
            (Array.from({length:9},(_,i)=>i)).forEach((i) => {
                body += "<rect x=";
                body += '"' + (850+i*8) + '"';
                body += " y=\"30\" width=\"4\" height=\"65\" rx=\"1\" fill=\"#10151a\"/>";
            });
        } else {
            (Array.from({length:7},(_,i)=>i)).forEach((i) => {
                (Array.from({length:7},(_,j)=>j)).forEach((j) => {
                    body += "<circle cx=";
                    body += '"' + (850+i*11) + '"';
                    body += " cy=";
                    body += '"' + (31+j*10) + '"';
                    body += " r=\"2.8\" fill=\"#10151a\"/>";
                });
            });
        }
        return shape(width, height, body);
    };

    // Approval 7846396112.
    art["switch-desktop-16"] = (count = 16, offset = 0, fixed = false) => {
        const width = 740;
        const height = 132;
        const single = fixed && count <= 8;
        let body = '';
        body += "<g transform=\"translate(119,0)\"><rect x=\"12\" y=\"116\" width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=\"466\" y=\"116\" width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=\"0\" y=\"7\" width=\"502\" height=\"110\" rx=\"5\" fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"6\" y=\"15\" width=\"490\" height=\"94\" rx=\"3\" fill=\"#20262d\"/><text x=\"17\" y=\"32\" font-size=\"9\" font-weight=\"bold\" fill=\"#e0e5e9\">NETWORK</text><text x=\"17\" y=\"43\" font-size=\"9\" font-weight=\"bold\" fill=\"#e0e5e9\">SWITCH</text><rect x=\"18\" y=\"57\" width=\"7\" height=\"5\" rx=\"1\" fill=\"#68777b\"/><text x=\"30\" y=\"62\" font-size=\"8\" fill=\"#aeb7c1\">PWR</text><rect x=\"110\" y=\"23\" width=\"360\" height=\"80\" rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        (Array.from({length:single ? count : Math.ceil(count / 2)},(_,i)=>i)).forEach((i) => {
            (single ? [0] : [0,1]).forEach((r) => {
                if (!single && i * 2 + r >= count) return;
                body += "<g transform=";
                body += '"' + (`translate(${117+i*44},${r===0?36:67})`) + '"' + ' data-art-port="' + (offset + (single ? i : i * 2 + r) + 1) + '"';
                body += "><rect width=\"35\" height=\"26\" rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=";
                body += '"' + (r===0?"M5 3H30V17H23V23H12V17H5Z":"M5 23H30V9H23V3H12V9H5Z") + '"';
                body += " fill=\"#0d1217\"/>";
                (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                    body += "<path d=";
                    body += '"' + (`M${8+j*2.7} ${r===0?5:22}v${r===0?5:-5}`) + '"';
                    body += " stroke=\"#c9ad64\" stroke-width=\"1\"/>";
                });
                body += "<rect x=\"2\" y=";
                body += '"' + (r===0?-5:28) + '"';
                body += " width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><rect x=\"27\" y=";
                body += '"' + (r===0?-5:28) + '"';
                body += " width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><text x=\"17.5\" y=";
                body += '"' + (r===0?-5:36) + '"';
                body += " font-size=\"10\" fill=\"#fff\" text-anchor=\"middle\">";
                body += (offset + (single ? i : i * 2 + r) + 1);
                body += "</text></g>";
            });
        });
        body += "</g>";
        return shape(width, height, body);
    };

    // Approval 7846284065.
    art["compact-4-5"] = (count, device) => {
        const width = 740;
        const height = 108;
        let body = '';
        body += "<g transform=";
        body += '"' + (`translate(${(740-(150+count*44))/2},0)`) + '"';
        body += "><rect x=\"12\" y=\"91\" width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=";
        body += '"' + (114+count*44) + '"';
        body += " y=\"91\" width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=\"0\" y=\"7\" width=";
        body += '"' + (150+count*44) + '"';
        body += " height=\"85\" rx=\"5\" fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"6\" y=\"15\" width=";
        body += '"' + (138+count*44) + '"';
        body += " height=\"69\" rx=\"3\" fill=\"#20262d\"/>";
        if (device==="Firewall") {
            body += "<path d=\"M17 24H31V34Q31 41 24 45Q17 41 17 34Z\" fill=\"none\" stroke=\"#aeb7c1\" stroke-width=\"1.3\"/><text x=\"37\" y=\"37\" font-size=\"10\" font-weight=\"bold\" fill=\"#e0e5e9\">FIREWALL</text>";
        } else {
            body += "<text x=\"17\" y=\"37\" font-size=\"12\" font-weight=\"bold\" fill=\"#e0e5e9\">ROUTER</text>";
        }
        (["PWR","SYS"]).forEach((label, i) => {
            body += "<rect x=";
            body += '"' + (18+i*43) + '"';
            body += " y=\"57\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#68777b\"/><text x=";
            body += '"' + (28+i*43) + '"';
            body += " y=\"62\" font-size=\"8\" fill=\"#aeb7c1\">";
            body += (label);
            body += "</text>";
        });
        body += "<rect x=\"110\" y=\"23\" width=";
        body += '"' + (count*44+8) + '"';
        body += " height=\"54\" rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        (Array.from({length:count},(_,i)=>i)).forEach((i) => {
            body += "<g transform=";
            body += '"' + (`translate(${117+i*44},36)`) + '"' + ' data-art-port="' + (i + 1) + '"';
            body += "><rect width=\"35\" height=\"32\" rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=\"M5 4H30V21H23V28H12V21H5Z\" fill=\"#0d1217\"/>";
            (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                body += "<path d=";
                body += '"' + (`M${8+j*2.7} 5v6`) + '"';
                body += " stroke=\"#c9ad64\" stroke-width=\"1\"/>";
            });
            body += "<rect x=\"2\" y=\"-5\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><rect x=\"27\" y=\"-5\" width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><text x=\"17.5\" y=\"-5\" font-size=\"10\" fill=\"#fff\" text-anchor=\"middle\">";
            body += (i+1);
            body += "</text></g>";
        });
        body += "</g>";
        return shape(width, height, body);
    };

    // Approval 7846332787.
    art["compact-8-16"] = (count, device, offset = 0, fixed = false) => {
        const width = 740;
        const height = 132;
        const single = fixed ? count <= 8 : count === 8;
        let body = '';
        body += "<g transform=";
        body += '"' + (`translate(${(740-502)/2},${!fixed && count===8?12:0})`) + '"';
        body += "><rect x=\"12\" y=";
        body += '"' + (!fixed && count===8?91:116) + '"';
        body += " width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=\"466\" y=";
        body += '"' + (!fixed && count===8?91:116) + '"';
        body += " width=\"24\" height=\"6\" rx=\"2\" fill=\"#171c21\"/><rect x=\"0\" y=\"7\" width=\"502\" height=";
        body += '"' + (!fixed && count===8?85:110) + '"';
        body += " rx=\"5\" fill=\"#343b43\" stroke=\"#747c84\"/><rect x=\"6\" y=\"15\" width=\"490\" height=";
        body += '"' + (!fixed && count===8?69:94) + '"';
        body += " rx=\"3\" fill=\"#20262d\"/>";
        if (device==="Firewall") {
            body += "<path d=\"M17 24H31V34Q31 41 24 45Q17 41 17 34Z\" fill=\"none\" stroke=\"#aeb7c1\" stroke-width=\"1.3\"/><text x=\"37\" y=\"37\" font-size=\"10\" font-weight=\"bold\" fill=\"#e0e5e9\">FIREWALL</text>";
        } else {
            body += "<text x=\"17\" y=\"37\" font-size=\"12\" font-weight=\"bold\" fill=\"#e0e5e9\">ROUTER</text>";
        }
        (["PWR","SYS"]).forEach((label, i) => {
            body += "<rect x=";
            body += '"' + (18+i*43) + '"';
            body += " y=\"57\" width=\"6\" height=\"4\" rx=\"1\" fill=\"#68777b\"/><text x=";
            body += '"' + (28+i*43) + '"';
            body += " y=\"62\" font-size=\"8\" fill=\"#aeb7c1\">";
            body += (label);
            body += "</text>";
        });
        body += "<rect x=\"110\" y=\"23\" width=\"360\" height=";
        body += '"' + (!fixed && count===8?54:80) + '"';
        body += " rx=\"2\" fill=\"#12171c\" stroke=\"#4b555f\"/>";
        (Array.from({length:single ? count : Math.ceil(count / 2)},(_,i)=>i)).forEach((i) => {
            ((single?[0]:[0,1])).forEach((r) => {
                if (!single && i * 2 + r >= count) return;
                body += "<g transform=";
                body += '"' + (`translate(${117+i*44},${single?36:r===0?36:67})`) + '"' + ' data-art-port="' + (offset + (single ? i : i * 2 + r) + 1) + '"';
                body += "><rect width=\"35\" height=";
                body += '"' + (single?32:26) + '"';
                body += " rx=\"1\" fill=\"#68737e\" stroke=\"#a0a9b2\" stroke-width=\".6\"/><path d=";
                body += '"' + (single?"M5 4H30V21H23V28H12V21H5Z":r===0?"M5 3H30V17H23V23H12V17H5Z":"M5 23H30V9H23V3H12V9H5Z") + '"';
                body += " fill=\"#0d1217\"/>";
                (Array.from({length:8},(_,j)=>j)).forEach((j) => {
                    body += "<path d=";
                    body += '"' + (`M${8+j*2.7} ${r===0?5:22}v${r===0?5:-5}`) + '"';
                    body += " stroke=\"#c9ad64\" stroke-width=\"1\"/>";
                });
                body += "<rect x=\"2\" y=";
                body += '"' + (r===0?-5:28) + '"';
                body += " width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><rect x=\"27\" y=";
                body += '"' + (r===0?-5:28) + '"';
                body += " width=\"6\" height=\"3\" rx=\"1\" fill=\"#6b787d\"/><text x=\"17.5\" y=";
                body += '"' + (r===0?-5:36) + '"';
                body += " font-size=\"10\" fill=\"#fff\" text-anchor=\"middle\">";
                body += (offset + (single ? i : i * 2 + r) + 1);
                body += "</text></g>";
            });
        });
        body += "</g>";
        return shape(width, height, body);
    };


    // Approved connector geometry shared by Hardware controls and read-only Topology artwork.
    const verticalOutletBody = '<path d="M9 3H33L38 9V23H4V9Z" fill="#11161b" stroke="#a5adb5"/>' +
        '<rect x="19" y="7" width="4" height="6" fill="#bbc1c7"/><rect x="10" y="14" width="4" height="6" fill="#bbc1c7"/>' +
        '<rect x="28" y="14" width="4" height="6" fill="#bbc1c7"/>';
    const horizontalOutletBody = '<path d="M16 5H40L45 11V30H11V11Z" fill="#11161b" stroke="#a5adb5"/>' +
        '<rect x="26" y="9" width="4" height="6" fill="#bbc1c7"/><rect x="17" y="19" width="4" height="6" fill="#bbc1c7"/>' +
        '<rect x="35" y="19" width="4" height="6" fill="#bbc1c7"/>';
    const upsOutletBody = '<path d="M33 5H61L66 11V30H28V11Z" fill="#11161b" stroke="#a5adb5"/>' +
        '<rect x="45" y="9" width="4" height="6" fill="#bbc1c7"/><rect x="36" y="19" width="4" height="6" fill="#bbc1c7"/>' +
        '<rect x="54" y="19" width="4" height="6" fill="#bbc1c7"/>';
    const injectorChassisBody = '<rect x="86" y="18" width="228" height="119" rx="9" fill="#343b43" stroke="#747c84"/>' +
        '<rect x="96" y="28" width="208" height="99" rx="5" fill="#20262d"/>' +
        '<text x="200" y="49" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">PoE Injector</text>' +
        '<rect x="195" y="60" width="10" height="5" rx="1" fill="#68777b"/>';
    const injectorPortBody = '<rect width="40" height="34" rx="2" fill="#68737e" stroke="#a0a9b2"/>' +
        '<path d="M5 4H35V22H27V30H13V22H5Z" fill="#0d1217"/>' +
        Array.from({length:8}, (_, index) => `<path d="M${9 + index * 3} 5v7" stroke="#c9ad64"/>`).join('');
    const injectorInputBody = '<rect width="32" height="25" rx="3" fill="#11161b" stroke="#a5adb5"/>' +
        '<circle cx="16" cy="12" r="7" fill="#252a30" stroke="#a5adb5"/><circle cx="16" cy="12" r="2" fill="#a5adb5"/>';

    function outlet(kind, vertical) {
        if (kind === 'UPS') return shape(94, 37, upsOutletBody);
        return vertical ? shape(42, 26, verticalOutletBody) : shape(56, 37, horizontalOutletBody);
    }

    // Horizontal PDU approval 7839715022.
    art['horizontal-pdu'] = (count, offset = 0, fixed = false) => {
        const width = fixed || !count ? 480 : 8 + count * 59;
        const height = 72;
        const sockets = Array.from({length:count}, (_, index) =>
            `<g transform="translate(${5 + index * 59},5)">${horizontalOutletBody}<text x="28" y="43" fill="#fff" font-size="9" text-anchor="middle">Outlet ${offset + index + 1}</text></g>`);
        return shape(width, height, `<rect width="${width}" height="${height}" rx="4" fill="#252a30"/>${sockets.join('')}`);
    };

    // UPS approval 7839800026.
    art.ups = (count, offset = 0, fixed = false) => {
        const width = 400;
        const height = fixed || !count ? 140 : 8 + Math.ceil(count / 4) * 66;
        const sockets = Array.from({length:count}, (_, index) =>
            `<g transform="translate(${5 + (index % 4) * 98},${5 + Math.floor(index / 4) * 66})">${upsOutletBody}<text x="47" y="43" fill="#fff" font-size="10" text-anchor="middle">Outlet ${offset + index + 1}</text></g>`);
        return shape(width, height, `<rect width="${width}" height="${height}" rx="4" fill="#252a30"/>${sockets.join('')}`);
    };

    // Shared geometry for the approved chassis, selectable Hardware connectors and overview artwork.
    function injectorGeometry(count) {
        const offset = Math.max(0, count - 1) * 51;
        return {
            width: 400, height: 185 + offset, offset,
            input: {x:200, y:128.5 + offset},
            channels: Array.from({length:count}, (_, index) => ({
                inX:113, outX:287, y:93 + index * 51, labelY:97 + index * 51,
            })),
        };
    }

    function injectorBody(offset) {
        return injectorChassisBody.replace('height="119"', 'height="' + (119 + offset) + '"')
            .replace('height="99"', 'height="' + (99 + offset) + '"');
    }

    // PoE Injector approval 7846521359 and the multi-channel approval in PR #604.
    art['poe-injector'] = count => {
        const {width, height, offset, input, channels} = injectorGeometry(count);
        const pairs = channels.flatMap((row, index) => ['Data In', 'PoE Out'].map((name, direction) => {
            const suffix = count === 1 ? '' : ` ${index + 1}`;
            const x = direction ? row.outX : row.inX;
            return `<g transform="translate(${x - 20},${row.y - 17})">${injectorPortBody}</g>` +
                `<text x="${direction ? 358 : 42}" y="${row.labelY}" fill="currentColor" font-size="12" text-anchor="middle">${name}${suffix}</text>`;
        }));
        return shape(width, height, injectorBody(offset) + pairs.join('') +
            `<g transform="translate(${input.x - 16},${input.y - 12.5})">${injectorInputBody}</g>` +
            `<text x="200" y="${input.y + 34.5}" font-size="12" fill="currentColor" text-anchor="middle">Power Input</text>`);
    };

    function injectorChassis(count) {
        const {width, height, offset} = injectorGeometry(count);
        return shape(width, height, injectorBody(offset)).replace('<svg ', '<svg preserveAspectRatio="none" ');
    }

    const mount = Object.freeze({
        rack: 'rack mounted', shelf: 'shelf mounted', desk: 'on a desk',
        floor: 'floor standing', unknown: 'unknown'
    });
    const desktopMounts = new Set([mount.desk, mount.shelf, 'desktop', 'tabletop / shelf mounted']);
    const standaloneMounts = new Set([...desktopMounts, mount.floor, 'tower / floor standing', 'under-desk mounted']);
    const equipmentMounts = new Set([...standaloneMounts, mount.rack, 'wall mounted', 'ceiling mounted',
        'pole mounted', 'din rail mounted', 'handheld', 'mobile', 'vehicle mounted']);
    const artwork = new Map();
    const token = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
    const countOf = value => {
        if (typeof value === 'string' && /^\d{1,16}$/.test(value)) value = Number(value);
        return Number.isSafeInteger(value) && value > 0 ? value : 0;
    };

    function networkFace(device, mounting, count) {
        if (mounting === mount.rack) {
            if (count === 48) return [device + '-rack-48', 'rack-48', [device]];
            if (count === 24) return device === 'Network Switch' ? ['switch-rack-24'] : [device + '-rack-24', 'rack-24', [device]];
            return device === 'Network Switch' && count === 16 ? ['switch-rack-16'] : [];
        }
        if (!desktopMounts.has(mounting)) return [];
        if (device === 'Network Switch') {
            if ([4, 5, 8].includes(count)) return ['switch-desktop-' + count, 'switch-compact', [count]];
            return count === 16 ? ['switch-desktop-16'] : [];
        }
        if ([4, 5].includes(count)) return [device + '-desktop-' + count, 'compact-4-5', [count, device]];
        if ([8, 16].includes(count)) return [device + '-desktop-' + count, 'compact-8-16', [count, device]];
        return [];
    }

    const networkFormTypes = new Set(['switch', 'layer 3 switch', 'router', 'firewall']);
    const outletFormTypes = new Set(['ups', 'pdu', 'pdu_horizontal', 'pdu_vertical']);

    function formNetworkFace(device, mounting) {
        if (mounting === mount.rack) return ['rack-48', 'rack-48', [device, 0]];
        return device === 'Network Switch'
            ? ['switch-desktop-16', 'switch-desktop-16', [0, 0, true]]
            : ['compact-8-16', 'compact-8-16', [0, device, 0, true]];
    }

    function formOutletKind(descriptor) {
        const type = token(descriptor.type);
        if (type === 'ups') return 'ups';
        return type === 'pdu_vertical' || token(descriptor.pduMountingOrientation) === 'vertical (0u)'
            ? 'vertical-pdu' : 'horizontal-pdu';
    }

    function formGraphicLayout(descriptor) {
        const type = token(descriptor.type);
        if (networkFormTypes.has(type)) {
            const rack = token(descriptor.mountType) === mount.rack;
            const total = countOf(descriptor.portModel?.count ?? descriptor.portCount);
            const banks = rack && type !== 'firewall' ? 6 : 1;
            const span = rack ? banks === 6 ? 148 : 908 : 360;
            const rows = !rack && total <= 8 ? 1 : 2;
            const columns = Math.ceil(total / rows);
            return {kind:'network', total, fits:true, rack, banks, span, rows, columns};
        }
        if (outletFormTypes.has(type)) {
            const kind = formOutletKind(descriptor);
            const total = countOf(type === 'ups' ? descriptor.powerOutlets : descriptor.pduOutletCount);
            const pitch = Math.max(1, kind === 'ups' ? 390 : kind === 'vertical-pdu' ? 280 : 470) /
                Math.max(kind === 'ups' ? 4 : 8, kind === 'ups' ? Math.ceil(total / 2) : total);
            return {kind, total, fits:descriptor.generalPreview || pitch >= (kind === 'vertical-pdu' ? 23 : 37)};
        }
        return null;
    }

    function formConnector(type) {
        return /^Q?SFP/i.test(type) ? 'sfp' : /RJ.?45|ETHERNET/i.test(type)
            ? 'rj45' : type ? 'other' : 'unrecorded';
    }

    function formConnectorMarkup(type) {
        const icon = portIcon(type);
        icon.firstElementChild.setAttribute('fill', '#68737e');
        icon.firstElementChild.setAttribute('stroke', '#a0a9b2');
        return icon.innerHTML;
    }

    function drawConnectorRun({id, x, y, pitch, across, count, first, last, step, type, markup}) {
        // Keep sub-pixel repetitions in SVG rather than allocating a DOM node per connector.
        // The full numbering and interval stay with each run; Hardware shows individual labels.
        const width = across ? pitch : 94, height = across ? 40 : pitch;
        return `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" x="${x}" y="${y}" width="${width}" height="${height}">${markup}</pattern></defs>`
            + `<rect x="${x}" y="${y}" width="${across ? count * pitch : width}" height="${across ? height : count * pitch}"`
            + ` fill="url(#${id})" data-connector-count="${count}" data-connector-first="${first}"`
            + ` data-connector-last="${last}" data-connector-step="${step}" data-art-connector="${type}"/>`;
    }

    function drawFormNetwork(descriptor, layout, base) {
        const {rack, banks, span, rows, columns, total} = layout;
        const bankColumns = Math.floor(columns / banks), remainder = columns % banks;
        const ranges = () => descriptor.portModel?.previewRanges?.() ?? [{start:1, end:total, first:1}];
        const flip = row => row ? 'translate(0,27) scale(1,-1)' : '';
        let body = '', serial = 0;
        for (let bank = 0; bank < banks; bank += 1) {
            const used = bankColumns + Number(bank < remainder);
            const slots = Math.max(rack ? banks === 6 ? 4 : 24 : 8, used);
            const pitch = rack && banks === 6 && slots === 4 ? 35 : (span - 8) / slots;
            const left = rack ? 30 + bank * 152 : 232;
            const top = rack ? 43 : 34;
            const start = (bank * bankColumns + Math.min(bank, remainder)) * rows + 1;
            const end = Math.min(total, start - 1 + used * rows);
            const size = Math.min(1, (pitch - Math.min(2, pitch / 8)) / 30);
            if (pitch < 1) {
                for (const range of ranges()) {
                    const low = Math.max(start, range.start), high = Math.min(end, range.end);
                    for (let row = 0; row < rows; row += 1) {
                        const first = low + (row + rows - (low - start) % rows) % rows;
                        if (first > high) continue;
                        const count = Math.floor((high - first) / rows) + 1;
                        const number = range.first + (first - range.start);
                        const x = left + Math.floor((first - start) / rows) * pitch;
                        const y = top + row * 32;
                        body += drawConnectorRun({id:'preview-connector-' + serial++, x, y,
                            pitch, across:true, count, first:number, last:number + (count - 1) * rows,
                            step:rows, type:formConnector(range.type || ''),
                            markup:`<g transform="scale(${size}) ${flip(row)}">${formConnectorMarkup(range.type || '')}</g>`});
                    }
                }
                continue;
            }
            for (let index = start; index <= end; index += 1) {
                const position = index - start, row = position % rows;
                const x = left + Math.floor(position / rows) * pitch, y = top + row * 32;
                const port = descriptor.portModel?.display(index);
                const number = port?.number ?? index;
                const type = port?.type || '';
                const font = Math.min(9, pitch / (0.65 * String(number).length));
                const labelY = row ? 27 * size + font : -2;
                body += `<g data-art-port="${number}" data-art-connector="${formConnector(type)}" transform="translate(${x},${y})">`
                    + `<g transform="scale(${size}) ${flip(row)}">${formConnectorMarkup(type)}</g>`
                    + `<text x="${15 * size}" y="${labelY}" fill="#fff" font-size="${font}" text-anchor="middle">${number}</text></g>`;
            }
        }
        return base.replace('</svg>', body + '</svg>');
    }

    function drawFormOutlets(kind, count) {
        if (count <= 8) return art[kind](count, 0, true);
        const vertical = kind === 'vertical-pdu';
        const ups = kind === 'ups';
        const [width, height, columns, span] = vertical ? [104, 290, 1, 280]
            : ups ? [400, 140, Math.ceil(count / 2), 390] : [480, 72, count, 470];
        const pitch = span / (vertical ? count : columns);
        const size = Math.min(1, (pitch - Math.min(3, pitch / 4)) / (vertical ? 35 : ups ? 94 : 56));
        const body = vertical ? verticalOutletBody : ups ? upsOutletBody : horizontalOutletBody;
        const sockets = [];
        if (pitch < 1) {
            for (let row = 0; row < (ups ? 2 : 1); row += 1) {
                const first = row * columns + 1;
                const length = ups ? Math.min(columns, count - first + 1) : count;
                sockets.push(drawConnectorRun({id:'preview-outlets-' + row, x:vertical ? 10 : 5,
                    y:5 + row * 66, pitch, across:!vertical, count:length, first, last:first - 1 + length,
                    step:1, type:'outlet', markup:`<g transform="scale(${size})">${body}</g>`}));
            }
        } else {
            for (let index = 0; index < count; index += 1) {
                const x = vertical ? 10 : 5 + index % columns * pitch;
                const y = vertical ? 5 + index * pitch : 5 + Math.floor(index / columns) * 66;
                sockets.push(`<g transform="translate(${x},${y}) scale(${size})">${body}<text x="${vertical ? 45 : ups ? 47 : 28}" y="${vertical ? 18 : 43}" fill="#fff" font-size="9" text-anchor="${vertical ? 'start' : 'middle'}">Outlet ${index + 1}</text></g>`);
            }
        }
        return shape(width, height, `<rect width="${width}" height="${height}" rx="4" fill="#252a30"/>${sockets.join('')}`);
    }

    const heightAwareChassis = new Set(['server-rack', 'controller-rack', 'tape-drive-rack', 'generic-rack']);

    function rackUnitsFor(key, descriptor) {
        const units = countOf(descriptor?.rackUHeight);
        // Rack positions are limited to 100U. Do not enlarge an image from invalid historical data.
        return heightAwareChassis.has(key) && units <= 100 ? units : 0;
    }

    function displayHeight(descriptor) {
        const units = rackUnitsFor(choose(descriptor)[0], descriptor);
        // Keep overview cards bounded without altering the proportions inside the allocated image.
        return Math.min(96, Math.round(48 * rackArtworkScale(units)));
    }

    function choose(descriptor) {
        if (!descriptor || typeof descriptor !== 'object') return [];
        const type = token(descriptor.type);
        const mounting = token(descriptor.mountType);
        const rack = mounting === mount.rack;
        const standalone = standaloneMounts.has(mounting);
        const portCount = countOf(descriptor.portCount);
        const outletCount = countOf(type === 'ups' ? descriptor.powerOutlets : descriptor.pduOutletCount);
        if (type === 'patch') return [24, 48].includes(portCount) ? ['patch-' + portCount] : [];
        // Topology is a read-only overview, not the interactive paged power schematic.
        // If a preview would be excessively dense, keep the existing named equipment card.
        if (['pdu_horizontal', 'pdu_vertical', 'pdu', 'ups'].includes(type)) {
            if ((!outletCount || outletCount > 48) && !descriptor.deviceForm) return [];
            const vertical = type === 'pdu_vertical' || token(descriptor.pduMountingOrientation) === 'vertical (0u)';
            const id = type === 'ups' ? 'ups' : vertical ? 'vertical-pdu' : 'horizontal-pdu';
            return [id, id, descriptor.deviceForm ? [0, 0, true] : [outletCount]];
        }
        if (type === '__caffoot_builtin_poe_injector__') {
            const channelCount = countOf(descriptor.poeChannelCount);
            if ((!channelCount || channelCount > 48) && !descriptor.deviceForm) return [];
            return ['poe-injector', 'poe-injector', [channelCount <= 48 ? channelCount : 0]];
        }
        if (['switch', 'layer 3 switch', 'router', 'firewall'].includes(type)) {
            const device = type === 'router' ? 'Router' : type === 'firewall' ? 'Firewall' : 'Network Switch';
            return descriptor.deviceForm ? formNetworkFace(device, mounting) : networkFace(device, mounting, portCount);
        }
        if (descriptor.isVirtual === true || ['virtual machine', 'server - virtual', 'virtual server'].includes(type)) return ['virtual-machine'];
        if (type === 'desktop') return ['workstation'];
        if (type === 'laptop' || type === 'tablet') return [type];
        if (type === '__caffoot_builtin_ip_camera__') {
            if (mounting === mount.desk) return ['camera-desk'];
            const variant = token(descriptor.cameraType);
            return ['camera-' + (['dome', 'turret', 'ptz'].includes(variant) ? variant : 'bullet')];
        }
        if (['server', 'physical server', 'server - physical'].includes(type) && (standalone || rack)) {
            return [rack ? 'server-rack' : 'server-tower'];
        }
        if (['nas', '__caffoot_builtin_nvr__'].includes(type) && (rack || standalone)) {
            return [(type === 'nas' ? 'nas-' : 'nvr-') + (rack ? 'rack' : 'desktop')];
        }
        if (['access point', 'ap', 'wireless access point'].includes(type)) {
            if (desktopMounts.has(mounting)) return ['ap-desk'];
            if (['ceiling mounted', 'wall mounted', 'pole mounted'].includes(mounting)) return ['ap-' + mounting.split(' ')[0]];
        }
        if (type === 'wireless lan controller' && equipmentMounts.has(mounting)) {
            return [rack ? 'controller-rack' : 'controller-desktop'];
        }
        if (type === 'printer' && (desktopMounts.has(mounting) || mounting === mount.floor)) {
            const model = token(descriptor.printerType) === 'multifunction' ? 'mfp' : 'printer';
            return [model + (mounting === mount.floor ? '-floor' : '-desktop')];
        }
        if (type === 'scanner') {
            const scanner = token(descriptor.scannerType).replaceAll(' ', '-');
            if (['flatbed', 'sheet-fed', 'flatbed-with-feeder', 'portable'].includes(scanner)) return ['scanner-' + scanner];
        }
        if (type === '__caffoot_builtin_ip_phone__') return ['ip-phone'];
        if (type === '__caffoot_builtin_print_server__') return ['print-server'];
        if (type === '__caffoot_builtin_tape_drive__' && (rack || standalone)) {
            return [rack ? 'tape-drive-rack' : 'tape-drive-desktop'];
        }
        if (type) return [rack ? 'generic-rack' : equipmentMounts.has(mounting) ? 'generic-standalone' : 'generic-unknown'];
        return [];
    }

    // Vertical PDU approval 7839610695: one numbered connector per row.
    art['vertical-pdu'] = (outletCount, offset = 0, fixed = false) => {
        const rows = Array.from({length: outletCount}, (_, index) =>
            `<g transform="translate(10,${5 + index * 35})">${verticalOutletBody}<text x="45" y="18" fill="#fff" font-size="9">Outlet ${offset + index + 1}</text></g>`);
        const height = fixed || !outletCount ? 290 : 10 + outletCount * 35;
        return shape(104, height, `<rect width="104" height="${height}" rx="4" fill="#252a30"/>${rows.join('')}`);
    };

    function svg(descriptor) {
        const [key, template = key, defaults = []] = choose(descriptor);
        if (!key) return '';
        const parameters = heightAwareChassis.has(key) ? [rackUnitsFor(key, descriptor)] : defaults;
        if (descriptor.deviceForm) {
            const layout = formGraphicLayout(descriptor);
            if (layout?.total && layout.fits) return layout.kind === 'network'
                ? drawFormNetwork(descriptor, layout, art[template](...parameters))
                : drawFormOutlets(layout.kind, layout.total);
        }
        const cacheKey = template + ':' + parameters.join(':');
        if (!artwork.has(cacheKey)) artwork.set(cacheKey, art[template](...parameters));
        return artwork.get(cacheKey);
    }

    function image(descriptor) {
        const svgText = svg(descriptor);
        return svgText ? 'data:image/svg+xml,' + encodeURIComponent(svgText) : '';
    }

    function formPreviewNotice(descriptor) {
        const layout = formGraphicLayout(descriptor);
        if (!layout?.total || layout.fits) return '';
        const noun = layout.kind === 'network' ? 'ports' : 'outlets';
        return layout.total.toLocaleString('en-GB') + ' recorded ' + noun +
            ' cannot be shown legibly together on this chassis.';
    }

    function key(descriptor) {
        return choose(descriptor)[0] ?? '';
    }

    window.CaffootEquipmentGraphics = Object.freeze({image, key, svg, outlet, displayHeight, formPreviewNotice, injectorGeometry,
        injectorPort: () => shape(40, 34, injectorPortBody),
        injectorChassis,
        injectorInput: () => shape(32, 25, injectorInputBody)
    });
})();
})();
